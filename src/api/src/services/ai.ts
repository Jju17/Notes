import { DefaultAzureCredential } from '@azure/identity';
import { config } from '../config';

const credential = new DefaultAzureCredential();

async function getAccessToken(): Promise<string> {
  const tokenResponse = await credential.getToken('https://cognitiveservices.azure.com/.default');
  return tokenResponse.token;
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const token = await getAccessToken();
  const response = await fetch(
    `${config.ai.projectEndpoint}/openai/deployments/${config.ai.embeddingDeployment}/embeddings?api-version=2024-06-01`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ input: text }),
    },
  );

  if (!response.ok) {
    throw new Error(`Embedding API error: ${response.status} ${await response.text()}`);
  }

  const data = await response.json();
  return data.data[0].embedding;
}

export async function rewriteText(text: string, style?: string): Promise<string> {
  const token = await getAccessToken();
  const systemPrompt = style
    ? `You are a helpful writing assistant. Rewrite the following text in a ${style} style. Maintain the original meaning but improve clarity and flow.`
    : 'You are a helpful writing assistant. Rewrite the following text to improve clarity, grammar, and flow while maintaining the original meaning.';

  const response = await fetch(
    `${config.ai.projectEndpoint}/openai/deployments/${config.ai.modelDeployment}/chat/completions?api-version=2024-06-01`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: text },
        ],
        temperature: 0.7,
        max_tokens: 4096,
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`AI rewrite error: ${response.status} ${await response.text()}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

export async function chatCompletion(
  systemPrompt: string,
  messages: Array<{ role: string; content: string }>,
): Promise<string> {
  const token = await getAccessToken();

  const response = await fetch(
    `${config.ai.projectEndpoint}/openai/deployments/${config.ai.modelDeployment}/chat/completions?api-version=2024-06-01`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
        temperature: 0.7,
        max_tokens: 4096,
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`Chat API error: ${response.status} ${await response.text()}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

export async function transcribeAudio(audioBuffer: Buffer, mimeType: string): Promise<string> {
  const token = await getAccessToken();
  const formData = new FormData();
  const blob = new Blob([audioBuffer], { type: mimeType });
  formData.append('file', blob, 'audio.webm');
  formData.append('model', 'whisper');

  const response = await fetch(
    `${config.ai.projectEndpoint}/openai/deployments/whisper/audio/transcriptions?api-version=2024-06-01`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    },
  );

  if (!response.ok) {
    throw new Error(`Transcription error: ${response.status} ${await response.text()}`);
  }

  const data = await response.json();
  return data.text;
}
