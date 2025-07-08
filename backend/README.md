# Backend - DevSecOps GitLab CI Generator

Backend của ứng dụng tạo tệp GitLab CI với các job DevSecOps.

## Công nghệ sử dụng

- FastAPI
- Python 3.8+
- PyYAML/ruamel.yaml (xử lý YAML)
- OpenAI (tích hợp AI tùy chọn)

## Cài đặt

```bash
# Cài đặt dependencies
pip install -r requirements.txt

# Chạy server trong chế độ phát triển
uvicorn app.main:app --reload

# Chạy server trong môi trường sản xuất
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## API Endpoints

- `POST /analyze-ci-yaml` - Upload và phân tích tệp `.gitlab-ci.yml`
- `POST /analyze-zip` - Phân tích mã nguồn dự án (tệp ZIP)
- `POST /suggest-ai-jobs` - Sử dụng AI để đề xuất jobs
- `POST /generate-ci` - Tạo tệp `.gitlab-ci.yml` mới
- `POST /gitlab/push` - Đẩy tệp YAML lên GitLab (cần OAuth2)
- `GET /gitlab/repos` - Lấy danh sách repo GitLab (cần OAuth2)

## Tùy chọn tích hợp AI

Trong môi trường sản xuất, bạn nên tích hợp OpenAI hoặc Ollama để đề xuất job dựa trên phân tích mã nguồn. Để làm điều này, cần thay thế đoạn mã mô phỏng trong hàm `suggest_ai_jobs` bằng tích hợp API thực tế. 