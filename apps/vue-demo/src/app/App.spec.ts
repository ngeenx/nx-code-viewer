import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('App', () => {
  // Node 26 defines its own localStorage, undefined unless started with
  // --localstorage-file, and it shadows the one of jsdom. The theme reads it
  // on import, so the app is loaded after the stub.
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('renders the layout with the page of the route', async () => {
    const [{ default: router }, { default: App }] = await Promise.all([
      import('../router'),
      import('./App.vue'),
    ]);
    await router.push('/');
    const wrapper = mount(App, { global: { plugins: [router] } });

    expect(wrapper.find('.logo').text()).toBe('Code Viewer');
    expect(wrapper.find('.nav-item.active').text()).toBe('Home');
  });
});
