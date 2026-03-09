import axios from 'axios';
import { PageData } from './scraper';

export type AIProvider = 'anthropic' | 'openai' | 'glm' | 'kimi' | 'openrouter';

export interface ManualPage {
  url: string;
  title: string;
  explanation: string;
  features: string[];
  howToUse: string[];
}

export interface OpenRouterModel {
  id: string;
  name: string;
  description: string;
}

export class AIService {
  private apiKey: string;
  private provider: AIProvider;
  private openRouterModel?: string;

  constructor(
    apiKey?: string, 
    provider: AIProvider = 'anthropic',
    openRouterModel?: string
  ) {
    this.apiKey = apiKey || this.getApiKeyFromEnv(provider);
    this.provider = provider;
    this.openRouterModel = openRouterModel;
    
    if (!this.apiKey) {
      throw new Error(`API key not provided. Set ${this.getEnvKeyName(provider)} environment variable.`);
    }
  }

  private getApiKeyFromEnv(provider: AIProvider): string {
    switch (provider) {
      case 'anthropic':
        return process.env.ANTHROPIC_API_KEY || '';
      case 'openai':
        return process.env.OPENAI_API_KEY || '';
      case 'glm':
        return process.env.GLM_API_KEY || '';
      case 'kimi':
        return process.env.KIMI_API_KEY || '';
      case 'openrouter':
        return process.env.OPENROUTER_API_KEY || '';
      default:
        return '';
    }
  }

  private getEnvKeyName(provider: AIProvider): string {
    switch (provider) {
      case 'anthropic':
        return 'ANTHROPIC_API_KEY';
      case 'openai':
        return 'OPENAI_API_KEY';
      case 'glm':
        return 'GLM_API_KEY';
      case 'kimi':
        return 'KIMI_API_KEY';
      case 'openrouter':
        return 'OPENROUTER_API_KEY';
      default:
        return 'API_KEY';
    }
  }

  async generateExplanation(pageData: PageData): Promise<ManualPage> {
    const prompt = this.buildPrompt(pageData);
    
    try {
      let explanation: string;
      
      switch (this.provider) {
        case 'anthropic':
          explanation = await this.callAnthropic(prompt);
          break;
        case 'openai':
          explanation = await this.callOpenAI(prompt);
          break;
        case 'glm':
          explanation = await this.callGLM(prompt);
          break;
        case 'kimi':
          explanation = await this.callKIMI(prompt);
          break;
        case 'openrouter':
          explanation = await this.callOpenRouter(prompt);
          break;
        default:
          throw new Error(`Unknown provider: ${this.provider}`);
      }

      return this.parseExplanation(pageData, explanation);
    } catch (error) {
      console.error(`Failed to generate explanation with ${this.provider}:`, error);
      return this.fallbackExplanation(pageData);
    }
  }

  private buildPrompt(pageData: PageData): string {
    return `You are a technical writer creating a user manual for a web application. 

Analyze the following page data and create a clear, concise explanation suitable for end users:

URL: ${pageData.url}
Title: ${pageData.title}
Description: ${pageData.description}

Main Headings:
${pageData.headings.map(h => `- ${h}`).join('\n')}

Available Actions/Buttons:
${pageData.buttons.map(b => `- ${b}`).join('\n')}

Links on page:
${pageData.links.slice(0, 10).map(l => `- ${l}`).join('\n')}

Forms/Input Fields:
${pageData.forms.map(f => `- ${f}`).join('\n')}

Page Content Preview:
${pageData.content.substring(0, 2000)}

Please provide:
1. A clear explanation of what this page is for (2-3 sentences)
2. Key features or functionality available on this page (bullet points)
3. Step-by-step instructions on how to use this page (if applicable)

Format your response as JSON:
{
  "explanation": "Brief description of the page purpose",
  "features": ["Feature 1", "Feature 2", "Feature 3"],
  "howToUse": ["Step 1", "Step 2", "Step 3"]
}`;
  }

  private async callAnthropic(prompt: string): Promise<string> {
    const response = await axios.post(
      'https://api.anthropic.com/v1/messages',
      {
        model: 'claude-3-haiku-20240307',
        max_tokens: 1500,
        messages: [
          { role: 'user', content: prompt }
        ]
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01'
        }
      }
    );

    return response.data.content[0].text;
  }

  private async callOpenAI(prompt: string): Promise<string> {
    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'user', content: prompt }
        ],
        max_tokens: 1500
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        }
      }
    );

    return response.data.choices[0].message.content;
  }

  private async callGLM(prompt: string): Promise<string> {
    // GLM (Zhipu AI) API
    const response = await axios.post(
      'https://open.bigmodel.cn/api/paas/v4/chat/completions',
      {
        model: 'glm-4-flash',
        messages: [
          { role: 'user', content: prompt }
        ],
        max_tokens: 1500
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        }
      }
    );

    return response.data.choices[0].message.content;
  }

  private async callKIMI(prompt: string): Promise<string> {
    // KIMI (Moonshot AI) API
    const response = await axios.post(
      'https://api.moonshot.cn/v1/chat/completions',
      {
        model: 'moonshot-v1-8k',
        messages: [
          { role: 'user', content: prompt }
        ],
        max_tokens: 1500
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        }
      }
    );

    return response.data.choices[0].message.content;
  }

  private async callOpenRouter(prompt: string): Promise<string> {
    // OpenRouter API - uses OpenAI-compatible format
    const model = this.openRouterModel || 'anthropic/claude-3-haiku';
    
    const response = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: model,
        messages: [
          { role: 'user', content: prompt }
        ],
        max_tokens: 1500
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
          'HTTP-Referer': 'https://manualbook-generator.local',
          'X-Title': 'Manual Book Generator'
        }
      }
    );

    return response.data.choices[0].message.content;
  }

  // Static method to fetch available OpenRouter models
  static async fetchOpenRouterModels(apiKey: string): Promise<OpenRouterModel[]> {
    try {
      const response = await axios.get('https://openrouter.ai/api/v1/models', {
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      });

      return response.data.data.map((model: any) => ({
        id: model.id,
        name: model.name || model.id,
        description: model.description || ''
      }));
    } catch (error) {
      console.error('Failed to fetch OpenRouter models:', error);
      return [];
    }
  }

  private parseExplanation(pageData: PageData, aiResponse: string): ManualPage {
    try {
      // Extract JSON from response (it might be wrapped in markdown code blocks)
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          url: pageData.url,
          title: pageData.title,
          explanation: parsed.explanation || 'No explanation provided.',
          features: parsed.features || [],
          howToUse: parsed.howToUse || []
        };
      }
    } catch (error) {
      console.warn('Failed to parse AI response as JSON, using text format');
    }

    // Fallback: parse text format
    const lines = aiResponse.split('\n').filter(l => l.trim());
    return {
      url: pageData.url,
      title: pageData.title,
      explanation: lines[0] || 'No explanation provided.',
      features: lines.filter(l => l.startsWith('-') || l.startsWith('*')).map(l => l.replace(/^[-*]\s*/, '')),
      howToUse: []
    };
  }

  private fallbackExplanation(pageData: PageData): ManualPage {
    return {
      url: pageData.url,
      title: pageData.title,
      explanation: `This is the "${pageData.title}" page. It provides access to various features and functions of the application.`,
      features: pageData.headings.slice(0, 5),
      howToUse: pageData.buttons.length > 0 
        ? [`Use the available buttons: ${pageData.buttons.slice(0, 3).join(', ')}`]
        : ['Navigate through the available options on this page.']
    };
  }
}