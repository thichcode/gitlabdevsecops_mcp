import React, { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import axios from 'axios';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { dark } from 'react-syntax-highlighter/dist/cjs/styles/prism';

// API URL
const API_URL = 'http://localhost:8000';

// Mẫu job DevSecOps
const DEVSECOPS_JOBS = [
  {
    id: 'trivy_scan',
    name: 'Trivy Scan',
    description: 'Quét container với Trivy để phát hiện lỗ hổng',
    recommended: true,
  },
  {
    id: 'sonarqube_scan',
    name: 'SonarQube Scan',
    description: 'Phân tích chất lượng mã và phát hiện lỗi bảo mật',
    recommended: true,
  },
  {
    id: 'coverity_scan',
    name: 'Coverity Scan',
    description: 'Phân tích mã tĩnh chuyên sâu với Coverity',
    recommended: false,
  },
  {
    id: 'owasp_dependency_check',
    name: 'OWASP Dependency Check',
    description: 'Phát hiện các lỗ hổng trong phụ thuộc',
    recommended: true,
  },
  {
    id: 'blackduck_scan',
    name: 'Black Duck Scan',
    description: 'Phân tích giấy phép và phụ thuộc',
    recommended: false,
  },
  {
    id: 'bandit_scan',
    name: 'Bandit Scan (Python)',
    description: 'Quét mã Python để tìm các vấn đề bảo mật',
    pythonOnly: true,
    recommended: false,
  },
  {
    id: 'npm_audit',
    name: 'NPM Audit (Node.js)',
    description: 'Quét lỗ hổng phụ thuộc trong dự án Node.js',
    nodeOnly: true,
    recommended: false,
  },
];

function App() {
  // State
  const [ciYamlFile, setCiYamlFile] = useState(null);
  const [sourceZipFile, setSourceZipFile] = useState(null);
  const [projectType, setProjectType] = useState('unknown');
  const [projectDir, setProjectDir] = useState('');
  const [ciFileData, setCiFileData] = useState(null);
  const [selectedJobs, setSelectedJobs] = useState([]);
  const [generatedYaml, setGeneratedYaml] = useState('');
  const [aiSuggestions, setAiSuggestions] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('upload');
  const [errorMessage, setErrorMessage] = useState('');

  // Dropzone cho file CI YAML
  const { getRootProps: getCiYamlRootProps, getInputProps: getCiYamlInputProps } = useDropzone({
    accept: {
      'text/yaml': ['.yml', '.yaml'],
    },
    maxFiles: 1,
    onDrop: async (acceptedFiles) => {
      if (acceptedFiles.length > 0) {
        setCiYamlFile(acceptedFiles[0]);
        await analyzeCiYaml(acceptedFiles[0]);
      }
    },
  });

  // Dropzone cho file ZIP
  const { getRootProps: getZipRootProps, getInputProps: getZipInputProps } = useDropzone({
    accept: {
      'application/zip': ['.zip'],
    },
    maxFiles: 1,
    onDrop: async (acceptedFiles) => {
      if (acceptedFiles.length > 0) {
        setSourceZipFile(acceptedFiles[0]);
        await analyzeZip(acceptedFiles[0]);
      }
    },
  });

  // Function để phân tích file YAML
  const analyzeCiYaml = async (file) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await axios.post(`${API_URL}/analyze-ci-yaml`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      setCiFileData(response.data);
      
      // Nếu đã có security jobs, chọn mặc định
      if (response.data.security_jobs && response.data.security_jobs.length > 0) {
        setSelectedJobs(response.data.security_jobs);
      }
    } catch (error) {
      setErrorMessage(`Lỗi khi phân tích file YAML: ${error.response?.data?.detail || error.message}`);
      console.error('Error analyzing YAML:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Function để phân tích file ZIP
  const analyzeZip = async (file) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await axios.post(`${API_URL}/analyze-zip`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      setProjectType(response.data.project_type);
      setProjectDir(response.data.project_dir);
      
      // Nếu có file CI, phân tích nó
      if (response.data.has_ci_file && response.data.ci_file_path) {
        await analyzeCiYamlFromPath(response.data.ci_file_path);
      }
      
      // Yêu cầu đề xuất từ AI
      await suggestJobs(response.data.project_dir);
    } catch (error) {
      setErrorMessage(`Lỗi khi phân tích file ZIP: ${error.response?.data?.detail || error.message}`);
      console.error('Error analyzing ZIP:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Function để phân tích file YAML từ đường dẫn
  const analyzeCiYamlFromPath = async (filePath) => {
    try {
      const response = await axios.post(`${API_URL}/analyze-ci-yaml-path`, {
        file_path: filePath,
      });
      
      setCiFileData(response.data);
      
      // Nếu đã có security jobs, chọn mặc định
      if (response.data.security_jobs && response.data.security_jobs.length > 0) {
        setSelectedJobs(response.data.security_jobs);
      }
    } catch (error) {
      console.error('Error analyzing YAML from path:', error);
    }
  };

  // Function để lấy đề xuất từ AI
  const suggestJobs = async (projectDir) => {
    try {
      const formData = new FormData();
      formData.append('project_dir', projectDir);
      
      const response = await axios.post(`${API_URL}/suggest-ai-jobs`, formData);
      
      setAiSuggestions(response.data);
      
      // Tự động chọn các job được đề xuất
      if (response.data.recommended_jobs) {
        setSelectedJobs((prev) => [
          ...new Set([...prev, ...response.data.recommended_jobs]),
        ]);
      }
    } catch (error) {
      console.error('Error getting AI suggestions:', error);
    }
  };

  // Function để tạo file CI
  const generateCiFile = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const formData = new FormData();
      
      if (ciFileData && ciFileData.file_path) {
        formData.append('base_file_path', ciFileData.file_path);
      }
      
      // Convert array to form compatible format
      selectedJobs.forEach((job) => {
        formData.append('selected_jobs', job);
      });
      
      formData.append('project_type', projectType);
      
      const response = await axios.post(`${API_URL}/generate-ci`, formData);
      
      setGeneratedYaml(response.data.content);
      setActiveTab('preview');
    } catch (error) {
      setErrorMessage(`Lỗi khi tạo file CI: ${error.response?.data?.detail || error.message}`);
      console.error('Error generating CI file:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Function để xử lý checkbox job
  const handleJobToggle = (jobId) => {
    setSelectedJobs((prev) => {
      if (prev.includes(jobId)) {
        return prev.filter((job) => job !== jobId);
      } else {
        return [...prev, jobId];
      }
    });
  };

  // Tải xuống YAML
  const downloadYaml = () => {
    const blob = new Blob([generatedYaml], { type: 'text/yaml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '.gitlab-ci.yml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Gửi lên GitLab (trong triển khai thực tế sẽ có tích hợp OAuth2)
  const pushToGitlab = async () => {
    setErrorMessage('');
    try {
      await axios.post(`${API_URL}/gitlab/push`);
      alert('API này cần tích hợp OAuth2 với GitLab trong triển khai thực tế');
    } catch (error) {
      setErrorMessage(`Lỗi khi đẩy lên GitLab: ${error.response?.data?.detail || error.message}`);
      console.error('Error pushing to GitLab:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-gitlab-navy text-white py-6">
        <div className="container mx-auto px-4">
          <h1 className="text-3xl font-bold flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="16 18 22 12 16 6"></polyline>
              <polyline points="8 6 2 12 8 18"></polyline>
              <line x1="2" y1="12" x2="22" y2="12"></line>
            </svg>
            DevSecOps GitLab CI Generator
          </h1>
          <p className="mt-2">Tạo tệp .gitlab-ci.yml với các job DevSecOps phù hợp cho dự án của bạn</p>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b">
        <div className="container mx-auto px-4">
          <div className="flex">
            <button
              className={`px-4 py-3 font-medium border-b-2 ${
                activeTab === 'upload'
                  ? 'border-gitlab-red text-gitlab-red'
                  : 'border-transparent hover:border-gray-300'
              }`}
              onClick={() => setActiveTab('upload')}
            >
              1. Tải lên tệp
            </button>
            <button
              className={`px-4 py-3 font-medium border-b-2 ${
                activeTab === 'configure'
                  ? 'border-gitlab-red text-gitlab-red'
                  : 'border-transparent hover:border-gray-300'
              }`}
              onClick={() => setActiveTab('configure')}
              disabled={!ciYamlFile && !sourceZipFile}
            >
              2. Cấu hình jobs
            </button>
            <button
              className={`px-4 py-3 font-medium border-b-2 ${
                activeTab === 'preview'
                  ? 'border-gitlab-red text-gitlab-red'
                  : 'border-transparent hover:border-gray-300'
              }`}
              onClick={() => setActiveTab('preview')}
              disabled={!generatedYaml}
            >
              3. Xem trước & Tải xuống
            </button>
          </div>
        </div>
      </div>

      {/* Error message */}
      {errorMessage && (
        <div className="container mx-auto px-4 mt-4">
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
            <p>{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="container mx-auto px-4 py-8">
        {isLoading && (
          <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
            <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-gitlab-red"></div>
          </div>
        )}

        {/* Upload tab */}
        {activeTab === 'upload' && (
          <div className="grid md:grid-cols-2 gap-8">
            {/* Upload CI YAML */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Tải lên .gitlab-ci.yml</h2>
              <div
                {...getCiYamlRootProps()}
                className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-gitlab-orange transition-colors cursor-pointer"
              >
                <input {...getCiYamlInputProps()} />
                {ciYamlFile ? (
                  <div>
                    <p className="text-green-600 font-medium">✓ {ciYamlFile.name}</p>
                    <p className="text-sm text-gray-500 mt-2">Nhấn để thay đổi tệp</p>
                  </div>
                ) : (
                  <div>
                    <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <p className="mt-4 text-sm text-gray-500">Kéo & thả tệp .gitlab-ci.yml vào đây</p>
                    <p className="mt-2 text-xs text-gray-400">hoặc nhấn để chọn tệp</p>
                  </div>
                )}
              </div>
              
              {ciFileData && (
                <div className="mt-4 p-4 bg-gray-50 rounded border">
                  <h3 className="font-medium mb-2">Thông tin tệp:</h3>
                  <ul className="text-sm">
                    <li><span className="font-medium">Stages:</span> {ciFileData.stages?.join(', ') || 'Không có'}</li>
                    <li><span className="font-medium">Jobs:</span> {ciFileData.jobs?.length || 0}</li>
                    <li><span className="font-medium">Security Jobs:</span> {ciFileData.security_jobs?.length || 0}</li>
                  </ul>
                </div>
              )}
            </div>

            {/* Upload ZIP */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Tải lên mã nguồn dự án (tùy chọn)</h2>
              <div
                {...getZipRootProps()}
                className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-gitlab-orange transition-colors cursor-pointer"
              >
                <input {...getZipInputProps()} />
                {sourceZipFile ? (
                  <div>
                    <p className="text-green-600 font-medium">✓ {sourceZipFile.name}</p>
                    <p className="text-sm text-gray-500 mt-2">Nhấn để thay đổi tệp</p>
                  </div>
                ) : (
                  <div>
                    <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <p className="mt-4 text-sm text-gray-500">Kéo & thả tệp .zip mã nguồn vào đây</p>
                    <p className="mt-2 text-xs text-gray-400">hoặc nhấn để chọn tệp</p>
                  </div>
                )}
              </div>
              
              {projectType !== 'unknown' && sourceZipFile && (
                <div className="mt-4 p-4 bg-gray-50 rounded border">
                  <h3 className="font-medium mb-2">Thông tin dự án:</h3>
                  <ul className="text-sm">
                    <li>
                      <span className="font-medium">Loại dự án:</span>{' '}
                      <span className="capitalize">{projectType}</span>
                    </li>
                    {aiSuggestions && (
                      <li className="mt-2">
                        <span className="font-medium">Đề xuất AI:</span>{' '}
                        <span className="text-gitlab-purple">{aiSuggestions.explanation}</span>
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>

            <div className="md:col-span-2 flex justify-end">
              <button
                onClick={() => setActiveTab('configure')}
                disabled={!ciYamlFile && !sourceZipFile}
                className={`px-6 py-2 rounded-md font-medium ${
                  !ciYamlFile && !sourceZipFile
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-gitlab-red text-white hover:bg-red-600'
                }`}
              >
                Tiếp theo: Cấu hình jobs
              </button>
            </div>
          </div>
        )}

        {/* Configure tab */}
        {activeTab === 'configure' && (
          <div>
            <div className="bg-white rounded-lg shadow p-6 mb-6">
              <h2 className="text-xl font-semibold mb-4">Chọn các job DevSecOps</h2>
              
              {projectType !== 'unknown' && (
                <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-md">
                  <h3 className="font-medium text-blue-800">
                    Loại dự án: <span className="capitalize">{projectType}</span>
                  </h3>
                  {aiSuggestions && (
                    <p className="mt-2 text-blue-600">
                      <span className="font-medium">Đề xuất AI:</span> {aiSuggestions.explanation}
                    </p>
                  )}
                </div>
              )}
              
              <div className="grid md:grid-cols-2 gap-4">
                {DEVSECOPS_JOBS.map((job) => {
                  // Only show language-specific jobs if project type matches
                  if (
                    (job.pythonOnly && projectType !== 'python') ||
                    (job.nodeOnly && projectType !== 'nodejs')
                  ) {
                    return null;
                  }

                  // Check if job is recommended by AI
                  const isAiRecommended = 
                    aiSuggestions?.recommended_jobs?.includes(job.id);

                  return (
                    <div
                      key={job.id}
                      className={`border rounded-md p-4 ${
                        isAiRecommended ? 'border-gitlab-purple bg-purple-50' : 'border-gray-200'
                      } ${
                        selectedJobs.includes(job.id) ? 'ring-2 ring-gitlab-orange' : ''
                      }`}
                    >
                      <div className="flex items-start">
                        <input
                          type="checkbox"
                          id={`job-${job.id}`}
                          checked={selectedJobs.includes(job.id)}
                          onChange={() => handleJobToggle(job.id)}
                          className="mt-1 h-4 w-4 text-gitlab-red focus:ring-gitlab-orange rounded"
                          data-testid={`job-checkbox-${job.id}`}
                        />
                        <div className="ml-3">
                          <label htmlFor={`job-${job.id}`} className="font-medium">
                            {job.name}
                            {isAiRecommended && (
                              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">
                                AI đề xuất
                              </span>
                            )}
                          </label>
                          <p className="text-sm text-gray-500 mt-1">{job.description}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between">
              <button
                onClick={() => setActiveTab('upload')}
                className="px-6 py-2 rounded-md font-medium border border-gray-300 hover:bg-gray-50"
              >
                Quay lại
              </button>
              <button
                onClick={generateCiFile}
                disabled={selectedJobs.length === 0}
                className={`px-6 py-2 rounded-md font-medium ${
                  selectedJobs.length === 0
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-gitlab-red text-white hover:bg-red-600'
                }`}
              >
                Tạo file .gitlab-ci.yml
              </button>
            </div>
          </div>
        )}

        {/* Preview tab */}
        {activeTab === 'preview' && (
          <div>
            <div className="bg-white rounded-lg shadow p-6 mb-6">
              <h2 className="text-xl font-semibold mb-4">Xem trước .gitlab-ci.yml</h2>
              <div className="bg-gray-900 rounded-md overflow-hidden">
                <SyntaxHighlighter
                  language="yaml"
                  style={dark}
                  showLineNumbers
                  customStyle={{ margin: 0, padding: '1rem' }}
                >
                  {generatedYaml}
                </SyntaxHighlighter>
              </div>
            </div>

            <div className="flex justify-between">
              <button
                onClick={() => setActiveTab('configure')}
                className="px-6 py-2 rounded-md font-medium border border-gray-300 hover:bg-gray-50"
              >
                Quay lại
              </button>
              <div className="space-x-4">
                <button
                  onClick={downloadYaml}
                  className="px-6 py-2 rounded-md font-medium bg-gitlab-purple text-white hover:bg-purple-700"
                >
                  Tải xuống .gitlab-ci.yml
                </button>
                <button
                  onClick={pushToGitlab}
                  className="px-6 py-2 rounded-md font-medium bg-gitlab-red text-white hover:bg-red-600"
                >
                  Đẩy lên GitLab
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-gitlab-navy text-white py-6 mt-12">
        <div className="container mx-auto px-4 text-center">
          <p>DevSecOps GitLab CI Generator &copy; {new Date().getFullYear()}</p>
          <p className="text-sm mt-2">Được xây dựng với FastAPI, React và Tailwind CSS</p>
        </div>
      </footer>
    </div>
  );
}

export default App; 