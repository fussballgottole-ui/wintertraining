import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// jsdom kennt kein Scrollen
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.location.hash = '';
  window.history.replaceState(null, '', '/');
});
