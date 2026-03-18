// SkillMatch Frontend Application
class SkillMatchApp {
  constructor() {
    this.apiBase = 'http://localhost:5000/api';
    this.currentUser = null;
    this.token = localStorage.getItem('token');
    
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.checkAuthStatus();
    this.loadInitialContent();
  }

  setupEventListeners() {
    // Navigation
    document.addEventListener('DOMContentLoaded', () => {
      // Auth forms
      this.setupAuthForms();
      
      // Navigation links
      this.setupNavigation();
      
      // Search functionality
      this.setupSearch();
      
      // Job/Task forms
      this.setupForms();
    });
  }

  setupAuthForms() {
    // Register form
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
      registerForm.addEventListener('submit', (e) => this.handleRegister(e));
    }

    // Login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => this.handleLogin(e));
    }

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => this.handleLogout());
    }
  }

  setupNavigation() {
    // Show/hide auth sections
    const authLinks = document.querySelectorAll('[data-auth]');
    authLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = link.getAttribute('data-auth');
        this.showSection(target);
      });
    });
  }

  setupSearch() {
    const searchForm = document.getElementById('searchForm');
    if (searchForm) {
      searchForm.addEventListener('submit', (e) => this.handleSearch(e));
    }
  }

  setupForms() {
    // Job posting form
    const jobForm = document.getElementById('jobForm');
    if (jobForm) {
      jobForm.addEventListener('submit', (e) => this.handleJobPost(e));
    }

    // Task posting form
    const taskForm = document.getElementById('taskForm');
    if (taskForm) {
      taskForm.addEventListener('submit', (e) => this.handleTaskPost(e));
    }
  }

  // API Methods
  async apiCall(endpoint, options = {}) {
    const url = `${this.apiBase}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    };

    if (this.token) {
      config.headers.Authorization = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, config);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || 'API request failed');
      }
      
      return data;
    } catch (error) {
      console.error('API Error:', error);
      this.showNotification(error.message, 'error');
      throw error;
    }
  }

  // Authentication Methods
  async handleRegister(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const userData = {
      firstName: formData.get('firstName'),
      lastName: formData.get('lastName'),
      email: formData.get('email'),
      password: formData.get('password'),
      title: formData.get('title')
    };

    try {
      const response = await this.apiCall('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
      });

      this.token = response.data.token;
      this.currentUser = response.data.user;
      localStorage.setItem('token', this.token);
      
      this.showNotification('Registration successful!', 'success');
      this.updateUIForAuth();
      this.showSection('dashboard');
    } catch (error) {
      this.showNotification('Registration failed: ' + error.message, 'error');
    }
  }

  async handleLogin(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const loginData = {
      email: formData.get('email'),
      password: formData.get('password')
    };

    try {
      const response = await this.apiCall('/auth/login', {
        method: 'POST',
        body: JSON.stringify(loginData)
      });

      this.token = response.data.token;
      this.currentUser = response.data.user;
      localStorage.setItem('token', this.token);
      
      this.showNotification('Login successful!', 'success');
      this.updateUIForAuth();
      this.showSection('dashboard');
    } catch (error) {
      this.showNotification('Login failed: ' + error.message, 'error');
    }
  }

  handleLogout() {
    this.token = null;
    this.currentUser = null;
    localStorage.removeItem('token');
    
    this.showNotification('Logged out successfully', 'success');
    this.updateUIForAuth();
    this.showSection('home');
  }

  async checkAuthStatus() {
    if (this.token) {
      try {
        const response = await this.apiCall('/auth/me');
        this.currentUser = response.data.user;
        this.updateUIForAuth();
      } catch (error) {
        this.token = null;
        localStorage.removeItem('token');
      }
    }
  }

  // Content Loading Methods
  async loadInitialContent() {
    await this.loadJobs();
    await this.loadTasks();
    await this.loadUsers();
  }

  async loadJobs() {
    try {
      const response = await this.apiCall('/jobs?limit=6');
      this.displayJobs(response.data.jobs);
    } catch (error) {
      console.error('Failed to load jobs:', error);
    }
  }

  async loadTasks() {
    try {
      const response = await this.apiCall('/micro-tasks?limit=6');
      this.displayTasks(response.data.tasks);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    }
  }

  async loadUsers() {
    try {
      const response = await this.apiCall('/users?limit=6');
      this.displayUsers(response.data.users);
    } catch (error) {
      console.error('Failed to load users:', error);
    }
  }

  // Display Methods
  displayJobs(jobs) {
    const container = document.getElementById('jobsContainer');
    if (!container) return;

    container.innerHTML = jobs.map(job => `
      <div class="column is-4">
        <div class="card">
          <div class="card-content">
            <h4 class="title is-4">${job.title}</h4>
            <p class="subtitle is-6">${job.company?.name || 'Company'}</p>
            <p>${job.description.substring(0, 100)}...</p>
            <div class="tags">
              ${job.requiredSkills?.slice(0, 3).map(skill => 
                `<span class="tag is-info">${skill}</span>`
              ).join('') || ''}
            </div>
            <div class="mt-3">
              <span class="tag is-success">$${job.compensation?.minAmount || 0}</span>
              <span class="tag is-warning">${job.employmentType}</span>
            </div>
            <button class="button is-primary mt-3" onclick="app.applyToJob('${job._id}')">
              Apply Now
            </button>
          </div>
        </div>
      </div>
    `).join('');
  }

  displayTasks(tasks) {
    const container = document.getElementById('tasksContainer');
    if (!container) return;

    container.innerHTML = tasks.map(task => `
      <div class="column is-4">
        <div class="card">
          <div class="card-content">
            <h4 class="title is-4">${task.title}</h4>
            <p>${task.description.substring(0, 100)}...</p>
            <div class="tags">
              <span class="tag is-info">${task.category}</span>
              <span class="tag is-warning">${task.complexity}</span>
            </div>
            <div class="mt-3">
              <span class="tag is-success">$${task.budget?.amount || 0}</span>
              <span class="tag is-info">${task.estimatedHours}h</span>
            </div>
            <button class="button is-primary mt-3" onclick="app.applyToTask('${task._id}')">
              Apply
            </button>
          </div>
        </div>
      </div>
    `).join('');
  }

  displayUsers(users) {
    const container = document.getElementById('usersContainer');
    if (!container) return;

    container.innerHTML = users.map(user => `
      <div class="column is-4">
        <div class="card profile-card">
          <div class="card-content has-text-centered">
            <img src="${user.profileImage || 'https://via.placeholder.com/150'}" 
                 alt="${user.firstName}" class="profile-image">
            <h4 class="title is-4 mt-3">${user.firstName} ${user.lastName}</h4>
            <p class="subtitle is-6">${user.title || 'Professional'}</p>
            <div class="tags">
              ${user.skills?.slice(0, 3).map(skill => 
                `<span class="tag is-info">${skill.name}</span>`
              ).join('') || ''}
            </div>
            <button class="button is-outlined is-primary mt-3" onclick="app.viewProfile('${user._id}')">
              View Profile
            </button>
          </div>
        </div>
      </div>
    `).join('');
  }

  // Search Methods
  async handleSearch(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const query = formData.get('searchQuery');
    const type = formData.get('searchType') || 'all';

    try {
      const response = await this.apiCall(`/search?q=${encodeURIComponent(query)}&type=${type}`);
      this.displaySearchResults(response.data);
    } catch (error) {
      this.showNotification('Search failed: ' + error.message, 'error');
    }
  }

  displaySearchResults(results) {
    const container = document.getElementById('searchResults');
    if (!container) return;

    let html = '<div class="columns is-multiline">';
    
    if (results.users?.data?.length) {
      html += '<div class="column is-12"><h3 class="title is-4">Users</h3></div>';
      results.users.data.forEach(user => {
        html += `
          <div class="column is-4">
            <div class="card">
              <div class="card-content">
                <h5 class="title is-5">${user.firstName} ${user.lastName}</h5>
                <p>${user.title || 'Professional'}</p>
              </div>
            </div>
          </div>
        `;
      });
    }

    if (results.jobs?.data?.length) {
      html += '<div class="column is-12"><h3 class="title is-4">Jobs</h3></div>';
      results.jobs.data.forEach(job => {
        html += `
          <div class="column is-4">
            <div class="card">
              <div class="card-content">
                <h5 class="title is-5">${job.title}</h5>
                <p>${job.company?.name || 'Company'}</p>
              </div>
            </div>
          </div>
        `;
      });
    }

    html += '</div>';
    container.innerHTML = html;
  }

  // Form Handling Methods
  async handleJobPost(e) {
    e.preventDefault();
    if (!this.currentUser) {
      this.showNotification('Please login to post a job', 'error');
      return;
    }

    const formData = new FormData(e.target);
    const jobData = {
      title: formData.get('title'),
      description: formData.get('description'),
      company: {
        name: formData.get('companyName')
      },
      requiredSkills: formData.get('skills').split(',').map(s => s.trim()),
      compensation: {
        type: formData.get('compensationType'),
        minAmount: parseFloat(formData.get('minAmount')),
        maxAmount: parseFloat(formData.get('maxAmount'))
      },
      employmentType: formData.get('employmentType'),
      experienceLevel: formData.get('experienceLevel')
    };

    try {
      await this.apiCall('/jobs', {
        method: 'POST',
        body: JSON.stringify(jobData)
      });

      this.showNotification('Job posted successfully!', 'success');
      e.target.reset();
      this.loadJobs();
    } catch (error) {
      this.showNotification('Failed to post job: ' + error.message, 'error');
    }
  }

  async handleTaskPost(e) {
    e.preventDefault();
    if (!this.currentUser) {
      this.showNotification('Please login to post a task', 'error');
      return;
    }

    const formData = new FormData(e.target);
    const taskData = {
      title: formData.get('title'),
      description: formData.get('description'),
      requiredSkills: formData.get('skills').split(',').map(s => s.trim()),
      category: formData.get('category'),
      complexity: formData.get('complexity'),
      estimatedHours: parseFloat(formData.get('estimatedHours')),
      budget: {
        amount: parseFloat(formData.get('budget'))
      },
      deadline: formData.get('deadline')
    };

    try {
      await this.apiCall('/micro-tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      });

      this.showNotification('Task posted successfully!', 'success');
      e.target.reset();
      this.loadTasks();
    } catch (error) {
      this.showNotification('Failed to post task: ' + error.message, 'error');
    }
  }

  // Application Methods
  async applyToJob(jobId) {
    if (!this.currentUser) {
      this.showNotification('Please login to apply', 'error');
      return;
    }

    try {
      await this.apiCall(`/jobs/${jobId}/apply`, {
        method: 'POST',
        body: JSON.stringify({
          coverLetter: 'I am interested in this position.'
        })
      });

      this.showNotification('Application submitted successfully!', 'success');
    } catch (error) {
      this.showNotification('Failed to apply: ' + error.message, 'error');
    }
  }

  async applyToTask(taskId) {
    if (!this.currentUser) {
      this.showNotification('Please login to apply', 'error');
      return;
    }

    try {
      await this.apiCall(`/micro-tasks/${taskId}/apply`, {
        method: 'POST'
      });

      this.showNotification('Application submitted successfully!', 'success');
    } catch (error) {
      this.showNotification('Failed to apply: ' + error.message, 'error');
    }
  }

  // UI Methods
  updateUIForAuth() {
    const authElements = document.querySelectorAll('.auth-required');
    const guestElements = document.querySelectorAll('.guest-only');
    const userInfo = document.getElementById('userInfo');

    if (this.currentUser) {
      authElements.forEach(el => el.style.display = 'block');
      guestElements.forEach(el => el.style.display = 'none');
      
      if (userInfo) {
        userInfo.innerHTML = `
          <span class="has-text-white">Welcome, ${this.currentUser.firstName}!</span>
          <button class="button is-small is-light ml-2" onclick="app.handleLogout()">Logout</button>
        `;
      }
    } else {
      authElements.forEach(el => el.style.display = 'none');
      guestElements.forEach(el => el.style.display = 'block');
      
      if (userInfo) {
        userInfo.innerHTML = '';
      }
    }
  }

  showSection(sectionName) {
    const sections = document.querySelectorAll('.page-section');
    sections.forEach(section => {
      section.style.display = 'none';
    });

    const targetSection = document.getElementById(sectionName + 'Section');
    if (targetSection) {
      targetSection.style.display = 'block';
    }
  }

  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification is-${type === 'error' ? 'danger' : type === 'success' ? 'success' : 'info'}`;
    notification.innerHTML = `
      <button class="delete" onclick="this.parentElement.remove()"></button>
      ${message}
    `;

    const container = document.getElementById('notifications') || document.body;
    container.appendChild(notification);

    setTimeout(() => {
      notification.remove();
    }, 5000);
  }

  viewProfile(userId) {
    // Navigate to user profile
    this.showSection('profile');
    // Load user profile data
    this.loadUserProfile(userId);
  }

  async loadUserProfile(userId) {
    try {
      const response = await this.apiCall(`/users/${userId}`);
      this.displayUserProfile(response.data.user);
    } catch (error) {
      this.showNotification('Failed to load profile: ' + error.message, 'error');
    }
  }

  displayUserProfile(user) {
    const container = document.getElementById('profileContainer');
    if (!container) return;

    container.innerHTML = `
      <div class="card">
        <div class="card-content">
          <div class="columns">
            <div class="column is-3">
              <img src="${user.profileImage || 'https://via.placeholder.com/200'}" 
                   alt="${user.firstName}" class="profile-image">
            </div>
            <div class="column is-9">
              <h2 class="title is-2">${user.firstName} ${user.lastName}</h2>
              <p class="subtitle is-4">${user.title || 'Professional'}</p>
              <p>${user.bio || 'No bio available'}</p>
              
              <div class="mt-4">
                <h4 class="title is-4">Skills</h4>
                <div class="tags">
                  ${user.skills?.map(skill => 
                    `<span class="tag is-info">${skill.name} (${skill.level})</span>`
                  ).join('') || 'No skills listed'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}

// Initialize the app
const app = new SkillMatchApp(); 