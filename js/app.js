/**
 * OmniConvert Core App Controller
 * Handles global theme persistence, system preferences, keyboard shortcuts & navigation
 */

(function () {
  // Theme initialization before DOM load to avoid flash of wrong theme
  const savedTheme = localStorage.getItem('omniconvert_theme');
  const systemPrefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
  const isLight = savedTheme === 'light' || (!savedTheme && systemPrefersLight);
  
  if (isLight) {
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
  } else {
    document.documentElement.classList.remove('light');
    document.documentElement.classList.add('dark');
  }

  document.addEventListener('DOMContentLoaded', () => {
    // Light / Dark Theme Toggle
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const htmlRoot = document.documentElement;

    function applyTheme(light) {
      if (light) {
        htmlRoot.classList.remove('dark');
        htmlRoot.classList.add('light');
        localStorage.setItem('omniconvert_theme', 'light');
      } else {
        htmlRoot.classList.remove('light');
        htmlRoot.classList.add('dark');
        localStorage.setItem('omniconvert_theme', 'dark');
      }
    }

    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', () => {
        const currentlyLight = htmlRoot.classList.contains('light');
        applyTheme(!currentlyLight);
      });
    }

    // Global drag-and-drop prevention on window to avoid browser navigating away if dropped outside dropzone
    window.addEventListener('dragover', (e) => e.preventDefault(), false);
    window.addEventListener('drop', (e) => e.preventDefault(), false);
  });
})();
