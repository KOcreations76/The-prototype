import { test, expect } from '@playwright/test';

test.describe('CRM Lead Creation Flow', () => {

  test('should allow a user to log in, create a new seller lead, and see it in the directory', async ({ page }) => {
    // 1. Login
    await page.goto('/login');
    
    // Wait for the login form to be ready
    await expect(page.getByLabel('Email')).toBeVisible();

    // Fill in credentials
    await page.getByLabel('Email').fill('test@example.com');
    await page.getByLabel('Password').first().fill('password');
    
    // Click Sign In button
    await page.getByRole('button', { name: 'Sign In' }).click();

    // Wait for successful login and navigation to the dashboard
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    
    // --- REVISED ROBUSTNESS CHECK ---
    // Ensure the navigation link is fully enabled before clicking it to prevent flakiness
    await expect(page.getByRole('link', { name: 'Seller Leads' })).toBeEnabled(); 

    // 2. Navigate to Seller Leads and Create Lead
    await page.getByRole('link', { name: 'Seller Leads' }).click();
    await expect(page).toHaveURL('/sales');

    // Click the "Create New Lead" button to open the form dialog
    await page.getByRole('button', { name: 'Create New Lead' }).click();
    
    // Wait for the dialog to appear and fill out the form
    await expect(page.getByRole('heading', { name: 'Create New Seller Lead' })).toBeVisible();
    await page.getByLabel('Seller Full Name').fill('Acme Corp');
    
    // Select the status
    await page.getByLabel('Status').click();
    await page.getByRole('option', { name: 'New' }).click();
    
    // Click the final create button inside the dialog
    await page.getByRole('button', { name: 'Create Lead' }).click();

    // 3. Verify the lead was created
    // The dialog should close, and we should see the new lead in the table.
    // We check the table row that contains the text 'Acme Corp'.
    await expect(page.getByRole('row', { name: /Acme Corp/i })).toBeVisible();
    
    // Verify the status in that same row is 'New'
    const newLeadRow = page.getByRole('row', { name: /Acme Corp/i });
    await expect(newLeadRow.getByText('New')).toBeVisible();
  });

});