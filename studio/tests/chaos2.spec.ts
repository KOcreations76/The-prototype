
import { test, expect } from '@playwright/test';

// Define the maximum number of random interactions
const MAX_CHAOS_STEPS = 50;

test.describe('CRM Stability Chaos Test (Monkey Test)', () => {

    test('should survive 50 random interactions without crashing', async ({ page }) => {
        let interactionCount = 0;

        // 1. Authentication (Prerequisite for stability testing)
        await page.goto('/login');
        await page.getByLabel('Email').fill('test@example.com');
        await page.getByLabel('Password').first().fill('password');
        await page.getByRole('button', { name: 'Sign In' }).click();
        await expect(page).toHaveURL('/');
        await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

        // 2. Error Logging Setup (Crucial for a Chaos Test)
        page.on('console', msg => {
            if (msg.type() === 'error' || msg.type() === 'warning') {
                console.log(`[Browser Console ${msg.type().toUpperCase()}]: ${msg.text()}`);
                // Optional: Fail the test immediately on severe errors
                // expect(msg.type()).not.toBe('error'); 
            }
        });
        page.on('pageerror', error => {
            console.error(`[Uncaught Exception]: ${error.message}`);
            // Force fail on an uncaught exception
            expect(true).toBe(false); 
        });

        // 3. The Interaction Loop
        while (interactionCount < MAX_CHAOS_STEPS) {
            interactionCount++;

            // Select all interactive elements: buttons, links, and text inputs
            const interactiveElements = await page.locator('button, a[href], input[type="text"], textarea').all();
            
            if (interactiveElements.length === 0) {
                console.warn('Chaos Test: No interactive elements found on page. Ending test early.');
                break;
            }

            // Pick a random element
            const randomIndex = Math.floor(Math.random() * interactiveElements.length);
            const element = interactiveElements[randomIndex];
            
            // Determine the type and perform a random action
            const tagName = await element.evaluate(el => el.tagName);

            try {
                if (tagName === 'INPUT' || tagName === 'TEXTAREA') {
                    // Action: Type random text into an input field
                    const randomString = Math.random().toString(36).substring(2, 12);
                    await element.fill(randomString);
                } else {
                    // Action: Click a button or link
                    await element.click({ timeout: 1000, trial: true }); // Use trial click to avoid clicking disabled elements
                    await element.click({ timeout: 1000 });
                }
                
                // Add a small pause to allow the application to process the click/navigation
                await page.waitForTimeout(500); 

            } catch (e) {
                // Ignore elements that might disappear or be briefly disabled
                console.log(`Skipped interaction #${interactionCount} due to brief element error.`);
            }
        }
        
        console.log(`\nChaos Test Completed: ${interactionCount} random interactions performed.`);
    });
});