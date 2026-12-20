import { describe, it, expect } from 'vitest';
import { TABS, isTabActive } from './tabs';

const activeFor = (pathname: string) => TABS.filter((tab) => isTabActive(tab, pathname)).map((tab) => tab.label);

describe('tabs', () => {
  it('has four tabs: Today, Train, Progress, You', () => {
    expect(TABS.map((t) => t.label)).toEqual(['Today', 'Train', 'Progress', 'You']);
  });

  it('lights exactly one tab for each main route', () => {
    expect(activeFor('/today')).toEqual(['Today']);
    expect(activeFor('/current')).toEqual(['Today']);
    expect(activeFor('/gym/1')).toEqual(['Today']);
    expect(activeFor('/train')).toEqual(['Train']);
    expect(activeFor('/workout')).toEqual(['Train']);
    expect(activeFor('/programs')).toEqual(['Train']);
    expect(activeFor('/plans/templates')).toEqual(['Train']);
    expect(activeFor('/routines')).toEqual(['Train']);
    expect(activeFor('/routines/abc/play')).toEqual(['Train']);
    expect(activeFor('/cardio')).toEqual(['Progress']);
    expect(activeFor('/history')).toEqual(['Progress']);
    expect(activeFor('/progress')).toEqual(['Progress']);
    expect(activeFor('/settings')).toEqual(['You']);
    expect(activeFor('/habits')).toEqual(['You']);
  });

  it('the Hevy inbox belongs to Today and other Hevy paths to You', () => {
    expect(activeFor('/hevy/inbox')).toEqual(['Today']);
    expect(activeFor('/hevy')).toEqual(['You']);
  });

  it('matches whole path segments only', () => {
    expect(activeFor('/todayish')).toEqual([]);
    expect(activeFor('/hevy/inboxes')).toEqual(['You']);
  });
});
