
const API_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "openai/gpt-oss-20b";

async function testGroq() {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw new Error("Groq API key is missing.");
  }

  const response = await fetch(API_URL, {
    method: "POST",

    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },

    body: JSON.stringify({
      model: MODEL,
      messages: [
        {
          role: "system",
          content: "You are Piku, a cheerful and playful little blob character. Keep your response friendly and short."
        },
        {
          role: "user",
          content: "Hey Piku! What's your favourite thing to do?"
        }
      ],
      max_completion_tokens: 150
    })
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("Groq API error:", data);
    return;
  }

  const reply = data.choices?.[0]?.message?.content;

  console.log("\nModel:", MODEL);
  console.log("Piku says:", reply);
}

testGroq().catch(error => {
  console.error("Request failed:", error.message);
});
