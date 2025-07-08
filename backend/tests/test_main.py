import pytest
from fastapi.testclient import TestClient
from app.main import app
import os
import tempfile
import shutil
import zipfile

client = TestClient(app)

@pytest.fixture
def temp_dir():
    # Tạo thư mục tạm
    temp_dir = tempfile.mkdtemp()
    yield temp_dir
    # Dọn dẹp sau khi test
    shutil.rmtree(temp_dir)

def test_analyze_ci_yaml(temp_dir):
    # Tạo file YAML mẫu
    yaml_content = """
stages:
  - build
  - test
  - deploy

build:
  stage: build
  script:
    - echo "Building..."
    """
    
    with open(os.path.join(temp_dir, ".gitlab-ci.yml"), "w") as f:
        f.write(yaml_content)
    
    # Test upload file
    with open(os.path.join(temp_dir, ".gitlab-ci.yml"), "rb") as f:
        response = client.post("/analyze-ci-yaml", files={"file": f})
    
    assert response.status_code == 200
    data = response.json()
    assert "stages" in data
    assert "jobs" in data
    assert len(data["stages"]) == 3
    assert len(data["jobs"]) == 1

def test_analyze_zip(temp_dir):
    # Tạo project mẫu
    project_dir = os.path.join(temp_dir, "test_project")
    os.makedirs(project_dir)
    
    # Tạo file requirements.txt để xác định là dự án Python
    with open(os.path.join(project_dir, "requirements.txt"), "w") as f:
        f.write("fastapi==0.110.0")
    
    # Tạo file ZIP
    zip_path = os.path.join(temp_dir, "test.zip")
    with zipfile.ZipFile(zip_path, 'w') as zipf:
        zipf.write(os.path.join(project_dir, "requirements.txt"), "requirements.txt")
    
    # Test upload file
    with open(zip_path, "rb") as f:
        response = client.post("/analyze-zip", files={"file": f})
    
    assert response.status_code == 200
    data = response.json()
    assert data["project_type"] == "python"
    assert "project_dir" in data
    assert not data["has_ci_file"]

def test_suggest_ai_jobs(temp_dir):
    # Test suggest jobs
    response = client.post("/suggest-ai-jobs", data={"project_dir": temp_dir})
    assert response.status_code == 200
    data = response.json()
    assert "recommended_jobs" in data
    assert "explanation" in data

def test_generate_ci(temp_dir):
    # Test generate CI
    response = client.post("/generate-ci", data={
        "base_file_path": os.path.join(temp_dir, ".gitlab-ci.yml"),
        "selected_jobs": ["trivy_scan", "sonarqube_scan"],
        "project_type": "python"
    })
    assert response.status_code == 200
    data = response.json()
    assert "content" in data
    assert "trivy_scan" in data["content"]
    assert "sonarqube_scan" in data["content"]

def test_gitlab_repos():
    # Test get GitLab repos
    response = client.get("/gitlab/repos")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) > 0
    assert all("id" in repo and "name" in repo for repo in data)

def test_gitlab_push():
    # Test push to GitLab
    response = client.post("/gitlab/push", json={
        "repo_id": "123",
        "branch": "main",
        "content": "test content"
    })
    assert response.status_code == 200
    data = response.json()
    assert "message" in data 