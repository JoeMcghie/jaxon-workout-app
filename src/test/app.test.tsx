import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import App from '../App';
import { seedDemo } from '../preview/demo';
import { db } from '../db';

// A walk through the main screens with sample data, to catch screens that crash.
describe('app smoke test', () => {
  it('opens every tab, runs a session and saves it', async () => {
    await seedDemo();
    render(<App />);
    await screen.findByText(/, Jaxon/, {}, { timeout: 4000 });
    expect(screen.getByText("Today's plan")).toBeTruthy();

    const page = () => within(document.querySelector('.page:not([hidden])') as HTMLElement);
    const tab = (name: string) => fireEvent.click(within(document.querySelector('.tabbar') as HTMLElement).getByText(name));

    tab('Calendar');
    await screen.findByText('Calendar', { selector: '.large-title' });
    expect(document.querySelectorAll('.week-day').length).toBe(7);
    fireEvent.click(screen.getByText('Month'));
    await waitFor(() => expect(document.querySelectorAll('.mcell').length).toBe(42));

    tab('Library');
    await screen.findByText('Library', { selector: '.large-title' });
    fireEvent.click(await page().findByText('Goblet squat'));
    await screen.findByText('How to do it');

    tab('Progress');
    await screen.findByText('Recent personal bests');
    await screen.findAllByText('PB');

    tab('Workouts');
    await screen.findByText('Soccer templates');
    fireEvent.click(page().getAllByText('Lower body strength A')[0]);
    await screen.findByText('Copy and edit');
    fireEvent.click(screen.getByText('Start'));

    await screen.findByText('Next part', {}, { timeout: 4000 });
    // Go to the first main block and tick a set
    fireEvent.click(screen.getByText('Next part'));
    await screen.findByText('Goblet squat', { selector: 'h3' });
    fireEvent.click(screen.getAllByLabelText('Done')[0]);
    await screen.findByText('Skip rest', {}, { timeout: 4000 });
    fireEvent.click(screen.getByText('Skip rest'));
    await waitFor(() => expect(screen.queryByText('Skip rest')).toBeNull());

    fireEvent.click(screen.getByText('End'));
    fireEvent.click(await screen.findByText('Finish and save'));
    fireEvent.click(await screen.findByText('Save session'));
    await waitFor(async () => expect(await db.active.get('current')).toBeUndefined());
    const sessions = await db.sessions.toArray();
    expect(sessions.filter((s) => s.endedAt).length).toBeGreaterThanOrEqual(3);
  }, 20000);
});
