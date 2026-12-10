/**
 * ChargeShare India - UI Helpers & Security Utilities
 * Electric Teal Premium Palette C
 */

// Toast notification system
export const showToast = (message, type = 'info', duration = 4000) => {
  let container = document.getElementById('cs-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'cs-toast-container';
    container.className = 'fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = 'pointer-events-auto flex items-start gap-3 p-4 rounded-lg border text-sm font-body shadow-xl transition-all duration-300 transform translate-y-2 opacity-0';

  let borderClass = 'border-[#888888]/40 bg-[#FAFAFA] text-[#171717]';
  let iconName = 'info';
  let iconColor = 'text-[#171717]';

  if (type === 'success') {
    borderClass = 'border-[#171717]/60 bg-[#FAFAFA] text-[#171717]';
    iconName = 'check-circle-2';
    iconColor = 'text-[#171717]';
  } else if (type === 'error') {
    borderClass = 'border-[#FF6B6B]/60 bg-[#FAFAFA] text-[#171717]';
    iconName = 'alert-triangle';
    iconColor = 'text-[#FF6B6B]';
  } else if (type === 'warning') {
    borderClass = 'border-[#0070F3]/60 bg-[#FAFAFA] text-[#171717]';
    iconName = 'alert-circle';
    iconColor = 'text-[#0070F3]';
  }

  toast.className += ` ${borderClass}`;
  toast.innerHTML = `
    <i data-lucide="${iconName}" class="${iconColor} w-5 h-5 shrink-0 mt-0.5"></i>
    <div class="flex-1 text-xs sm:text-sm leading-relaxed">${message}</div>
    <button class="text-[#666666] hover:text-[#171717] text-xs font-mono ml-1" onclick="this.parentElement.remove()">✕</button>
  `;

  container.appendChild(toast);

  // Initialize Lucide icons on the toast if loaded
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons({ root: toast });
  }

  // Animate in
  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
    toast.classList.add('translate-y-0', 'opacity-100');
  });

  // Auto remove
  setTimeout(() => {
    toast.classList.remove('translate-y-0', 'opacity-100');
    toast.classList.add('translate-y-2', 'opacity-0');
    setTimeout(() => toast.remove(), 300);
  }, duration);
};

// Toggle password visibility with Lucide icon refresh
export const setupPasswordToggle = (toggleBtnId, passwordInputId) => {
  const toggleBtn = document.getElementById(toggleBtnId);
  const passwordInput = document.getElementById(passwordInputId);
  if (!toggleBtn || !passwordInput) return;

  toggleBtn.addEventListener('click', (e) => {
    e.preventDefault();
    const isPassword = passwordInput.getAttribute('type') === 'password';
    passwordInput.setAttribute('type', isPassword ? 'text' : 'password');
    
    toggleBtn.innerHTML = isPassword 
      ? '<i data-lucide="eye-off" class="w-4 h-4 text-[#666666] hover:text-[#171717]"></i>'
      : '<i data-lucide="eye" class="w-4 h-4 text-[#666666] hover:text-[#171717]"></i>';
      
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons({ root: toggleBtn });
    }
  });
};

// Set button loading state
export const setButtonLoading = (button, isLoading, normalText = 'Submit') => {
  if (!button) return;
  button.disabled = isLoading;
  if (isLoading) {
    button.dataset.originalText = button.innerHTML;
    button.innerHTML = `
      <span class="inline-flex items-center justify-center gap-2">
        <i data-lucide="loader-2" class="w-4 h-4 animate-spin text-current"></i>
        <span>Authenticating...</span>
      </span>
    `;
    button.classList.add('opacity-75', 'cursor-not-allowed');
  } else {
    button.innerHTML = button.dataset.originalText || normalText;
    button.classList.remove('opacity-75', 'cursor-not-allowed');
  }
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons({ root: button });
  }
};

// Input validators
export const validateEmail = (email) => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(String(email).toLowerCase().trim());
};

export const validatePassword = (password) => {
  // Min 8 characters, at least 1 uppercase, 1 lowercase, 1 number
  if (!password || password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must include at least one uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must include at least one lowercase letter.' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must include at least one number.' };
  }
  return { valid: true };
};

export const validatePhone = (phone) => {
  // Indian phone number validator (10 digits, optionally prefixed with +91 or 0)
  const cleaned = String(phone).replace(/[\s\-\(\)]/g, '');
  const re = /^(?:\+91|91|0)?[6-9]\d{9}$/;
  return re.test(cleaned);
};

// Client-side brute force rate limiter
const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

export const checkRateLimit = (portalKey = 'user') => {
  const key = `cs_rate_limit_${portalKey}`;
  const now = Date.now();
  const data = JSON.parse(sessionStorage.getItem(key) || '{"attempts": 0, "lockoutUntil": 0}');

  if (data.lockoutUntil && data.lockoutUntil > now) {
    const remaining = Math.ceil((data.lockoutUntil - now) / 1000);
    return {
      allowed: false,
      remainingSeconds: remaining,
      message: `Too many failed attempts. Security cooldown active for ${remaining}s.`
    };
  }

  return { allowed: true, attempts: data.attempts };
};

export const recordFailedAttempt = (portalKey = 'user') => {
  const key = `cs_rate_limit_${portalKey}`;
  const now = Date.now();
  const data = JSON.parse(sessionStorage.getItem(key) || '{"attempts": 0, "lockoutUntil": 0}');

  data.attempts += 1;
  if (data.attempts >= MAX_ATTEMPTS) {
    data.lockoutUntil = now + (LOCKOUT_SECONDS * 1000);
    data.attempts = 0;
  }
  sessionStorage.setItem(key, JSON.stringify(data));
};

export const resetRateLimit = (portalKey = 'user') => {
  const key = `cs_rate_limit_${portalKey}`;
  sessionStorage.removeItem(key);
};

