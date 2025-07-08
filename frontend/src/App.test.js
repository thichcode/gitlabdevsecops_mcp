import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from './App';
import axios from 'axios';

// Mock axios
jest.mock('axios');

describe('App', () => {
  beforeEach(() => {
    // Reset mocks trước mỗi test
    jest.clearAllMocks();
  });

  test('renders header', () => {
    render(<App />);
    const headerElement = screen.getByText(/DevSecOps GitLab CI Generator/i);
    expect(headerElement).toBeInTheDocument();
  });

  test('handles CI YAML file upload', async () => {
    // Mock response từ API
    axios.post.mockResolvedValueOnce({
      data: {
        stages: ['build', 'test', 'deploy'],
        jobs: ['build'],
        security_jobs: []
      }
    });

    render(<App />);
    
    // Tạo file giả
    const file = new File(['test content'], '.gitlab-ci.yml', { type: 'text/yaml' });
    
    // Tìm dropzone và upload file
    const dropzone = screen.getByText(/Kéo & thả tệp .gitlab-ci.yml vào đây/i);
    
    // Tạo event object
    const dropEvent = {
      preventDefault: jest.fn(),
      dataTransfer: {
        files: [file],
        items: [
          {
            kind: 'file',
            type: 'text/yaml',
            getAsFile: () => file
          }
        ]
      }
    };

    // Trigger drop event
    fireEvent.drop(dropzone, dropEvent);

    // Kiểm tra loading state
    const loadingElement = screen.getByTestId('loading-indicator');
    expect(loadingElement).toHaveAttribute('role', 'status');

    // Đợi API call hoàn thành
    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/analyze-ci-yaml'),
        expect.any(FormData),
        expect.any(Object)
      );
    });

    // Kiểm tra thông tin file hiển thị
    expect(screen.getByText(/Stages:/i)).toBeInTheDocument();
    expect(screen.getByText(/Jobs:/i)).toBeInTheDocument();
  });

  test('handles source code ZIP upload', async () => {
    // Mock response từ API
    axios.post.mockResolvedValueOnce({
      data: {
        project_type: 'python',
        project_dir: '/tmp/test',
        has_ci_file: false
      }
    });

    render(<App />);
    
    // Tạo file ZIP giả
    const file = new File(['test content'], 'source.zip', { type: 'application/zip' });
    
    // Tìm dropzone và upload file
    const dropzone = screen.getByText(/Kéo & thả tệp .zip mã nguồn vào đây/i);
    
    // Tạo event object
    const dropEvent = {
      preventDefault: jest.fn(),
      dataTransfer: {
        files: [file],
        items: [
          {
            kind: 'file',
            type: 'application/zip',
            getAsFile: () => file
          }
        ]
      }
    };

    // Trigger drop event
    fireEvent.drop(dropzone, dropEvent);

    // Đợi API call hoàn thành
    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/analyze-zip'),
        expect.any(FormData),
        expect.any(Object)
      );
    });

    // Kiểm tra thông tin dự án hiển thị
    expect(screen.getByText(/Loại dự án:/i)).toBeInTheDocument();
  });

  test('handles job selection and CI generation', async () => {
    // Mock responses từ API
    axios.post
      .mockResolvedValueOnce({ data: { recommended_jobs: ['trivy_scan'], explanation: 'Test explanation' } })
      .mockResolvedValueOnce({ data: { content: 'test yaml content' } });

    render(<App />);
    
    // Chuyển sang tab cấu hình
    const configureTab = screen.getByText(/2. Cấu hình jobs/i);
    fireEvent.click(configureTab);

    // Chọn job bằng data-testid
    const jobCheckbox = screen.getByTestId('job-checkbox-trivy_scan');
    fireEvent.click(jobCheckbox);

    // Click nút tạo file
    const generateButton = screen.getByText(/Tạo file .gitlab-ci.yml/i);
    fireEvent.click(generateButton);

    // Đợi API call hoàn thành
    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/generate-ci'),
        expect.any(Object),
        expect.any(Object)
      );
    });

    // Kiểm tra xem preview tab đã hiển thị
    expect(screen.getByText(/Xem trước .gitlab-ci.yml/i)).toBeInTheDocument();
  });

  test('handles error states', async () => {
    // Mock error response
    const errorMessage = 'Test error message';
    axios.post.mockRejectedValueOnce({
      response: {
        data: {
          detail: errorMessage
        }
      }
    });

    render(<App />);
    
    // Tạo file giả
    const file = new File(['test content'], '.gitlab-ci.yml', { type: 'text/yaml' });
    
    // Upload file
    const dropzone = screen.getByText(/Kéo & thả tệp .gitlab-ci.yml vào đây/i);
    
    // Tạo event object
    const dropEvent = {
      preventDefault: jest.fn(),
      dataTransfer: {
        files: [file],
        items: [
          {
            kind: 'file',
            type: 'text/yaml',
            getAsFile: () => file
          }
        ]
      }
    };

    // Trigger drop event
    fireEvent.drop(dropzone, dropEvent);

    // Đợi error message hiển thị
    await waitFor(() => {
      const errorElement = screen.getByTestId('error-message');
      expect(errorElement).toHaveTextContent(errorMessage);
    });
  });
}); 