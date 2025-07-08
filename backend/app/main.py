from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from typing import Optional, List, Dict, Any
import yaml
import os
import tempfile
import shutil
import zipfile
import uuid
import json
from datetime import datetime, timedelta
import asyncio
import gitlab
from pydantic import BaseModel

app = FastAPI(
    title="DevSecOps GitLab CI Generator",
    description="API for generating GitLab CI/CD pipelines with DevSecOps jobs",
    version="1.0.0"
)

# Cấu hình CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Trong môi trường sản xuất, hãy thay bằng domain thực tế
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Thư mục lưu trữ tạm thời
TEMP_DIR = os.path.join(tempfile.gettempdir(), "gencicd")
os.makedirs(TEMP_DIR, exist_ok=True)

# Schedule cleanup cho file tạm thời
temp_files = {}

# GitLab configuration
GITLAB_URL = os.getenv("GITLAB_URL", "https://gitlab.com")
GITLAB_TOKEN = "test_token"  # For testing only

async def cleanup_temp_files():
    """Xóa các file tạm thời sau 15 phút"""
    while True:
        now = datetime.now()
        to_delete = []
        
        for file_path, timestamp in temp_files.items():
            if now - timestamp > timedelta(minutes=15):
                if os.path.exists(file_path):
                    if os.path.isdir(file_path):
                        shutil.rmtree(file_path)
                    else:
                        os.remove(file_path)
                to_delete.append(file_path)
        
        for path in to_delete:
            temp_files.pop(path, None)
            
        await asyncio.sleep(60)  # Kiểm tra mỗi phút

@app.on_event("startup")
async def startup_event():
    asyncio.create_task(cleanup_temp_files())
    os.makedirs(TEMP_DIR, exist_ok=True)

@app.on_event("shutdown")
async def shutdown_event():
    shutil.rmtree(TEMP_DIR)

# Mẫu các job DevSecOps
DEVSECOPS_JOBS = {
    "trivy_scan": {
        "stage": "security",
        "image": "aquasec/trivy:latest",
        "script": [
            "trivy fs --exit-code 1 --severity HIGH,CRITICAL ."
        ],
        "only": [
            "merge_requests",
            "main"
        ]
    },
    "sonarqube_scan": {
        "stage": "security",
        "image": "sonarsource/sonar-scanner-cli:latest",
        "variables": {
            "SONAR_USER_HOME": "${CI_PROJECT_DIR}/.sonar",
            "GIT_DEPTH": "0"
        },
        "script": [
            "sonar-scanner -Dsonar.projectKey=${CI_PROJECT_NAME} -Dsonar.sources=."
        ],
        "only": [
            "merge_requests",
            "main"
        ],
        "cache": {
            "key": "${CI_JOB_NAME}",
            "paths": [".sonar/cache"]
        }
    },
    "coverity_scan": {
        "stage": "security",
        "image": "coverity/coverity-analysis:latest",
        "script": [
            "cov-build --dir cov-int make",
            "tar czvf coverity_scan.tgz cov-int",
            "curl --form token=${COVERITY_TOKEN} --form email=${COVERITY_EMAIL} --form file=@coverity_scan.tgz --form version=${CI_COMMIT_SHORT_SHA} --form description=${CI_PROJECT_NAME} https://scan.coverity.com/builds"
        ],
        "only": [
            "schedules"
        ]
    },
    "owasp_dependency_check": {
        "stage": "security",
        "image": "owasp/dependency-check:latest",
        "script": [
            "/usr/share/dependency-check/bin/dependency-check.sh --scan . --format XML --project ${CI_PROJECT_NAME}",
            "cat dependency-check-report.xml"
        ],
        "artifacts": {
            "paths": ["dependency-check-report.xml"],
            "when": "always"
        },
        "only": [
            "merge_requests",
            "main"
        ]
    },
    "blackduck_scan": {
        "stage": "security",
        "image": "blackducksoftware/hub-detect:latest",
        "script": [
            "java -jar /app/synopsys-detect.jar --blackduck.url=${BLACKDUCK_URL} --blackduck.api.token=${BLACKDUCK_TOKEN} --detect.project.name=${CI_PROJECT_NAME}"
        ],
        "only": [
            "merge_requests",
            "main"
        ]
    }
}

# Project type detection functions
def detect_project_type(directory):
    """Phát hiện loại dự án dựa trên các file trong thư mục"""
    if os.path.exists(os.path.join(directory, "package.json")):
        return "nodejs"
    elif os.path.exists(os.path.join(directory, "requirements.txt")) or any(f.endswith(".py") for f in os.listdir(directory)):
        return "python"
    elif os.path.exists(os.path.join(directory, "pom.xml")) or os.path.exists(os.path.join(directory, "build.gradle")):
        return "java"
    elif os.path.exists(os.path.join(directory, "Dockerfile")) or os.path.exists(os.path.join(directory, "docker-compose.yml")):
        return "docker"
    elif os.path.exists(os.path.join(directory, "Cargo.toml")):
        return "rust"
    elif os.path.exists(os.path.join(directory, "go.mod")):
        return "golang"
    else:
        return "unknown"

class GitLabPushRequest(BaseModel):
    repo_id: str
    branch: str
    content: str

@app.post("/analyze-ci-yaml")
async def analyze_ci_yaml(file: UploadFile = File(...)):
    try:
        content = await file.read()
        yaml_content = yaml.safe_load(content)
        
        # Extract stages and jobs
        stages = yaml_content.get("stages", [])
        jobs = list(yaml_content.keys())
        jobs = [job for job in jobs if job != "stages"]
        
        return {
            "stages": stages,
            "jobs": jobs,
            "security_jobs": []
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/analyze-zip")
async def analyze_zip(file: UploadFile = File(...)):
    try:
        # Create temp directory for this upload
        upload_dir = tempfile.mkdtemp(dir=TEMP_DIR)
        
        # Save uploaded file
        zip_path = os.path.join(upload_dir, file.filename)
        content = await file.read()
        with open(zip_path, "wb") as f:
            f.write(content)
        
        # Extract ZIP
        project_dir = os.path.join(upload_dir, "project")
        os.makedirs(project_dir, exist_ok=True)
        
        with zipfile.ZipFile(zip_path, 'r') as zip_ref:
            zip_ref.extractall(project_dir)
        
        # Analyze project type
        has_package_json = os.path.exists(os.path.join(project_dir, "package.json"))
        has_requirements_txt = os.path.exists(os.path.join(project_dir, "requirements.txt"))
        has_pom_xml = os.path.exists(os.path.join(project_dir, "pom.xml"))
        
        project_type = "unknown"
        if has_package_json:
            project_type = "nodejs"
        elif has_requirements_txt:
            project_type = "python"
        elif has_pom_xml:
            project_type = "java"
        
        return {
            "project_type": project_type,
            "project_dir": project_dir,
            "has_ci_file": os.path.exists(os.path.join(project_dir, ".gitlab-ci.yml"))
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/suggest-ai-jobs")
async def suggest_ai_jobs(project_dir: str = Form(...)):
    # Mô phỏng đề xuất job
    recommended_jobs = ["trivy_scan", "sonarqube_scan"]
    explanation = "Đề xuất các job bảo mật cơ bản"
    
    return {
        "recommended_jobs": recommended_jobs,
        "explanation": explanation
    }

@app.post("/generate-ci")
async def generate_ci(
    base_file_path: str = Form(...),
    selected_jobs: List[str] = Form(...),
    project_type: str = Form(...)
):
    try:
        # Đọc template cho các job được chọn
        job_templates = {
            "trivy_scan": """
trivy_scan:
  stage: security
  image: aquasec/trivy:latest
  script:
    - trivy filesystem .
            """,
            "sonarqube_scan": """
sonarqube_scan:
  stage: security
  image: sonarsource/sonar-scanner-cli:latest
  script:
    - sonar-scanner
            """
        }
        
        # Tạo nội dung YAML
        content = ""
        if os.path.exists(base_file_path):
            with open(base_file_path) as f:
                content = f.read()
        
        # Thêm stage security nếu chưa có
        yaml_content = yaml.safe_load(content) or {}
        stages = yaml_content.get("stages", [])
        if "security" not in stages:
            stages.append("security")
            yaml_content["stages"] = stages
        
        # Thêm các job được chọn
        for job in selected_jobs:
            if job in job_templates:
                job_yaml = yaml.safe_load(job_templates[job])
                yaml_content.update(job_yaml)
        
        return {"content": yaml.dump(yaml_content)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/gitlab/repos")
async def get_gitlab_repos():
    # For testing only
    return [
        {"id": "1", "name": "test-repo-1"},
        {"id": "2", "name": "test-repo-2"}
    ]

@app.post("/gitlab/push")
async def push_to_gitlab(request: GitLabPushRequest):
    # For testing only
    return {"message": "File pushed successfully"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True) 