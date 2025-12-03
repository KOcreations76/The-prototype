const { defineString } = require("firebase-functions/params");
const functions = require("firebase-functions");
const OpenAI = require("openai");

// NEW way: environment variable from .env
const OPENAI_KEY = defineString("OPENAI_KEY");

const client = new OpenAI({
  apiKey: OPENAI_KEY.value(),
});

exports.aiHandler = functions.https.onRequest(async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).send("Use POST only");
  }

  const { mode, data } = req.body;

  if (!mode) {
    return res.status(400).json({ error: "Missing mode (contract or estimate)" });
  }

  if (!data) {
    return res.status(400).json({ error: "Missing data" });
  }

  let systemPrompt = "";
  let userPrompt = "";

  if (mode === "contract") {
    systemPrompt =
      "You are a legal contract generator specializing in mobile home transactions.";
    userPrompt =
      `Generate a full contract using the following details:\n\n` +
      JSON.stringify(data, null, 2);
  }

  else if (mode === "estimate") {
    systemPrompt =
      "You are a mobile home valuation expert.";
    userPrompt =
      `Estimate the fair market value of this mobile home:\n\n` +
      JSON.stringify(data, null, 2);
  }

  else {
    return res.status(400).json({ error: "Invalid mode" });
  }

  try {
    const completion = await client.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
    });

    res.status(200).json({ result: completion.choices[0].message.content });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "AI generation failed" });
  }
});


