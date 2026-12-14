export const themeStorageKey = 'bombyx-docs-theme';
export const themeBootstrap = `(function(){var theme;try{theme=localStorage.getItem('${themeStorageKey}')}catch{}if(theme!=='light'&&theme!=='dark')theme='light';document.documentElement.dataset.theme=theme})()`;
