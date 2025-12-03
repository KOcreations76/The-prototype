'use server';
/**
 * @fileOverview Generates a promissory note for a personal advance.
 *
 * - generatePromissoryNote - A function that handles the note generation process.
 * - GenerateNoteInput - The input type for the function.
 * - GenerateNoteOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateNoteInputSchema = z.object({
  borrowerName: z.string().describe("The full name of the person receiving the advance (the borrower)."),
  lenderName: z.string().describe("The name of the entity or person lending the money."),
  principalAmount: z.coerce.number().describe("The total amount of the advance in USD."),
  advanceDate: z.string().describe("The date the advance was given (e.g., YYYY-MM-DD)."),
  repaymentTerms: z.string().describe("A summary of the repayment terms (e.g., 'Lump sum due upon closing of the deal at [Property Address]' or 'Payable upon demand')."),
});
export type GenerateNoteInput = z.infer<typeof GenerateNoteInputSchema>;

const GenerateNoteOutputSchema = z.object({
  noteText: z.string().describe('The full text of the generated promissory note in Markdown format.'),
});
export type GenerateNoteOutput = z.infer<typeof GenerateNoteOutputSchema>;


export async function generatePromissoryNote(
  input: GenerateNoteInput
): Promise<GenerateNoteOutput> {
  return generateNoteFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generatePromissoryNotePrompt',
  input: {schema: GenerateNoteInputSchema},
  output: {schema: GenerateNoteOutputSchema},
  prompt: `You are a legal assistant. Your task is to generate a simple Promissory Note for a personal cash advance related to a real estate deal.

Generate the full note text based on the following details. The note should be professional, formatted in Markdown, and cover the essential terms.

**Key Information:**
- **Borrower:** {{{borrowerName}}}
- **Lender:** {{{lenderName}}}
- **Principal Amount:** \${{{principalAmount}}}
- **Date of Advance:** {{{advanceDate}}}
- **Repayment Terms:** {{{repaymentTerms}}}

**Promissory Note Sections to Include (in Markdown format):**
1.  **Title:** "Promissory Note"
2.  **Parties:** Clearly identify the Borrower and the Lender.
3.  **Promise to Pay:** State the principal amount and the promise to repay.
4.  **Repayment:** Detail the repayment terms as provided. Specify that there is 0% interest on this advance.
5.  **Default:** Briefly state the consequences if the borrower fails to pay.
6.  **Governing Law:** State that the agreement shall be governed by the laws of the state where the lender operates.
7.  **Signatures:** Include signature blocks for both the Borrower and the Lender with lines for printed name and date.

Please provide only the complete, formatted Markdown promissory note text as the output. Do not include any introductory or concluding text outside of the note itself.
`,
});

const generateNoteFlow = ai.defineFlow(
  {
    name: 'generateNoteFlow',
    inputSchema: GenerateNoteInputSchema,
    outputSchema: GenerateNoteOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
