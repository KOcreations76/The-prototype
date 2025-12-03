'use server';
/**
 * @fileOverview Generates a mobile home purchase agreement contract.
 *
 * - generateContract - A function that handles the contract generation process.
 * - GenerateContractInput - The input type for the generateContract function.
 * - GenerateContractOutput - The return type for the generateContract function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateContractInputSchema = z.object({
  sellerName: z.string().describe("The full name of the seller."),
  buyerName: z.string().describe("The full name of the buyer (Our Company)."),
  propertyAddress: z.string().describe("The full physical address of the mobile home, including lot number if applicable."),
  parkName: z.string().optional().describe("The name of the mobile home park, if applicable."),
  year: z.coerce.number().optional().describe("The year the mobile home was manufactured."),
  make: z.string().optional().describe("The make or manufacturer of the mobile home."),
  vin: z.string().optional().describe("The Vehicle Identification Number (VIN) of the mobile home."),
  purchasePrice: z.coerce.number().describe("The agreed-upon purchase price in USD."),
  closingDate: z.string().describe("The target date for closing the sale (e.g., YYYY-MM-DD)."),
});
export type GenerateContractInput = z.infer<typeof GenerateContractInputSchema>;

const GenerateContractOutputSchema = z.object({
  contractText: z.string().describe('The full text of the generated legal contract in Markdown format.'),
});
export type GenerateContractOutput = z.infer<typeof GenerateContractOutputSchema>;


export async function generateContract(
  input: GenerateContractInput
): Promise<GenerateContractOutput> {
  return generateContractFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateContractPrompt',
  input: {schema: GenerateContractInputSchema},
  output: {schema: GenerateContractOutputSchema},
  prompt: `You are a legal assistant specializing in real estate transactions. Your task is to generate a simple, clear, and legally sound Mobile Home Purchase Agreement.

Generate the full contract text based on the following details. The contract should be professional, formatted in Markdown, and cover the essential terms of the agreement.

**Key Information:**
- **Seller:** {{{sellerName}}}
- **Buyer:** {{{buyerName}}}
- **Property Address:** {{{propertyAddress}}}
- **Park Name:** {{{parkName}}}
- **Mobile Home Details:**
  - Year: {{{year}}}
  - Make: {{{make}}}
  - VIN: {{{vin}}}
- **Financials:**
  - Purchase Price: \${{{purchasePrice}}}
- **Dates:**
  - Agreement Date: (Use Today's Date)
  - Closing Date: {{{closingDate}}}

**Contract Sections to Include (in Markdown format):**
1.  **Parties:** Clearly identify the Seller and Buyer with their full names.
2.  **Property:** Describe the mobile home being sold (Year, Make, VIN, and full Address).
3.  **Purchase Price:** State the total purchase price in USD.
4.  **Closing:** Specify the closing date. State that ownership will be transferred upon receipt of full payment and that the seller will provide a clear title, free of any liens or encumbrances.
5.  **Condition of Property:** Include a standard "as-is" clause. This clause should state that the Buyer acknowledges they have had the opportunity to inspect the property and are purchasing it in its current condition, with all faults, and without any warranties from the Seller.
6.  **Governing Law:** State that the agreement shall be governed by the laws of the state in which the property is located.
7.  **Entire Agreement:** This agreement constitutes the entire agreement between the parties.
8.  **Signatures:** Include signature blocks for both the Seller and the Buyer with lines for printed name and date.

Please provide only the complete, formatted Markdown contract text as the output. Do not include any introductory or concluding text outside of the contract itself.
`,
});

const generateContractFlow = ai.defineFlow(
  {
    name: 'generateContractFlow',
    inputSchema: GenerateContractInputSchema,
    outputSchema: GenerateContractOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
