#!/bin/bash

# Màu sắc cho output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Hàm in thông báo
print_message() {
    echo -e "${YELLOW}[$(date '+%Y-%m-%d %H:%M:%S')] $1${NC}"
}

# Hàm in lỗi
print_error() {
    echo -e "${RED}[$(date '+%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
}

# Hàm in thành công
print_success() {
    echo -e "${GREEN}[$(date '+%Y-%m-%d %H:%M:%S')] $1${NC}"
}

# Hàm chạy test backend
run_backend_tests() {
    print_message "Running backend tests..."
    cd backend
    python -m pytest tests/ -v
    return $?
}

# Hàm chạy test frontend
run_frontend_tests() {
    print_message "Running frontend tests..."
    cd frontend
    npm test -- --watchAll=false
    return $?
}

# Hàm fix lỗi backend
fix_backend_errors() {
    print_message "Fixing backend errors..."
    cd backend
    
    # Kiểm tra và cài đặt dependencies
    if [ ! -d "venv" ]; then
        python -m venv venv
        source venv/bin/activate
        pip install -r requirements.txt
    else
        source venv/bin/activate
    fi
    
    # Chạy autopep8 để fix lỗi style
    autopep8 --in-place --aggressive --aggressive app/*.py tests/*.py
    
    # Chạy pylint để kiểm tra lỗi
    pylint app/*.py tests/*.py || true
    
    return 0
}

# Hàm fix lỗi frontend
fix_frontend_errors() {
    print_message "Fixing frontend errors..."
    cd frontend
    
    # Kiểm tra và cài đặt dependencies
    if [ ! -d "node_modules" ]; then
        npm install
    fi
    
    # Chạy ESLint để fix lỗi
    npx eslint --fix src/
    
    # Chạy Prettier để format code
    npx prettier --write src/
    
    return 0
}

# Hàm chính
main() {
    print_message "Starting automated testing and fixing..."
    
    # Tạo thư mục logs nếu chưa có
    mkdir -p logs
    
    # Chạy test backend
    if run_backend_tests; then
        print_success "Backend tests passed!"
    else
        print_error "Backend tests failed. Attempting to fix..."
        fix_backend_errors
        if run_backend_tests; then
            print_success "Backend tests passed after fixing!"
        else
            print_error "Backend tests still failing after fixes."
            exit 1
        fi
    fi
    
    # Chạy test frontend
    if run_frontend_tests; then
        print_success "Frontend tests passed!"
    else
        print_error "Frontend tests failed. Attempting to fix..."
        fix_frontend_errors
        if run_frontend_tests; then
            print_success "Frontend tests passed after fixing!"
        else
            print_error "Frontend tests still failing after fixes."
            exit 1
        fi
    fi
    
    print_success "All tests passed successfully!"
}

# Chạy hàm chính
main 