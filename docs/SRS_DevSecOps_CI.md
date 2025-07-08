# Software Requirements Specification (SRS)
## Project: DevSecOps GitLab CI Generator Web Tool

---

## 1. Overview

This web system helps developers and DevOps engineers automatically generate or enhance `.gitlab-ci.yml` files with proper DevSecOps scanning steps like:

- Trivy (container scanning)
- SonarQube (static code analysis)
- Coverity (binary analysis)
- OWASP Dependency Check
- Black Duck (license & dependency audit)

It also supports AI-powered job suggestion by analyzing the uploaded project source code (e.g., Python, Java, Node.js, etc.).

---

## 2. Functional Requirements

### 2.1 Upload `.gitlab-ci.yml` or Generate New
- Users can upload an existing `.gitlab-ci.yml` file or create one from scratch.

### 2.2 Upload Project Source Code
- Accepts `.zip` file containing source code.
- Detects project type (e.g., Python, Java, Node.js, Docker-based).

### 2.3 Auto-Insert DevSecOps Jobs
- System injects suitable jobs into the pipeline:
  - `trivy_scan`
  - `sonarqube_scan`
  - `coverity_scan`
  - `owasp_dependency_check`
  - `blackduck_scan`

### 2.4 AI-Based Job Suggestion (Optional)
- Uses AI (OpenAI GPT-4 or local Ollama) to:
  - Read project files
  - Suggest security jobs and explain rationale
  - Return JSON output with project type, job suggestions, explanation

### 2.5 Push `.gitlab-ci.yml` to GitLab
- Integrate with GitLab API.
- Allow users to login, select repository, and push generated file to target branch.

---

## 3. Non-Functional Requirements

### 3.1 Performance
- Process files under 1000 lines in <2 seconds.
- Extract `.zip` and detect project type in <3 seconds.

### 3.2 Security
- Uploaded files are deleted automatically after 15 minutes.
- GitLab tokens are not stored unless user explicitly allows.

### 3.3 Usability
- Web UI with drag-and-drop for uploads.
- Live preview of YAML diff (before and after job insertion).

---

## 4. Technical Stack

| Component    | Technology       |
|--------------|------------------|
| Frontend     | React, Tailwind  |
| Backend      | FastAPI (Python) |
| AI Engine    | OpenAI GPT API / Ollama |
| Auth         | GitLab OAuth2    |
| YAML Parser  | `ruamel.yaml` or `pyyaml` |
| Unit Testing | Pytest           |

---

## 5. AI Integration (Advanced)

### Prompt Flow (AI Suggestion Mode)
1. Extract `.py`, `.js`, `.yaml`, `Dockerfile`, `pom.xml`, etc.
2. Build system prompt:  
   ```text
   Analyze this code and suggest security jobs for GitLab CI/CD. Respond in JSON.
   ```
3. AI returns:
   ```json
   {
     "project_type": "python",
     "framework": "Flask",
     "recommended_jobs": ["bandit_scan", "trivy_scan", "sonarqube_scan"],
     "explanation": "Detected Flask. Bandit is useful for Python security issues."
   }
   ```

### Optional:
- Integrate AI inside n8n or backend microservice.

---

## 6. API Endpoints (Backend)

```http
POST /analyze-ci-yaml         # Upload existing .gitlab-ci.yml
POST /analyze-zip             # Upload zipped source code
POST /suggest-ai-jobs         # Optional, use AI for job suggestions
POST /generate-ci             # Generate YAML based on selection
POST /gitlab/push             # Push YAML to selected repo/branch
GET  /gitlab/repos            # List user's GitLab repos
```

---

## 7. Example Generated Job: `trivy_scan`

```yaml
trivy_scan:
  stage: security
  image: aquasec/trivy:latest
  script:
    - trivy fs --exit-code 1 --severity HIGH,CRITICAL .
  only:
    - merge_requests
    - main
```

---

## 8. Future Improvements

- GitHub Actions support
- IaC scanning (Terraform, K8s manifests)
- Live preview of pipeline flow
- Editable job templates
- Secrets scanner (GitLeaks, TruffleHog)
- Dashboard for scan result visualization

--- 