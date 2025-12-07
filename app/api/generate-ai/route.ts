export async function POST(req: Request) {
    console.log("AI route hit");
  
    const body = await req.json();
    console.log("Incoming body:", body);
  
    const response = await fetch(
      "https://us-central1-studio-2652290075-d8c64.cloudfunctions.net/aiHandler",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );
  
    const result = await response.json();
  
    return new Response(JSON.stringify(result), {
      headers: { "Content-Type": "application/json" },
    });
  }
  