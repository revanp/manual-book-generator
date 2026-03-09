import inquirer from 'inquirer';
import { WebScraper } from './scraper';
import { AIService, AIProvider, OpenRouterModel } from './ai';
import { ScreenshotService } from './screenshot';
import { PDFGenerator, PDFSection } from './pdf-generator';
import * as dotenv from 'dotenv';

dotenv.config();

interface CLIOptions {
  url: string;
  maxPages: number;
  apiKey?: string;
  provider: AIProvider;
  openRouterModel?: string;
  outputDir: string;
}

export class ManualGeneratorCLI {
  private scraper: WebScraper;
  private screenshotService: ScreenshotService;
  private pdfGenerator: PDFGenerator;

  constructor() {
    this.scraper = new WebScraper();
    this.screenshotService = new ScreenshotService('./screenshots');
    this.pdfGenerator = new PDFGenerator('./output');
  }

  async run(): Promise<void> {
    console.log('╔════════════════════════════════════════╗');
    console.log('║     Manual Book Generator v1.0         ║');
    console.log('║  Generate user manuals from web apps   ║');
    console.log('╚════════════════════════════════════════╝\n');

    try {
      const options = await this.promptForOptions();
      await this.generateManual(options);
    } catch (error) {
      console.error('\n❌ Error:', error instanceof Error ? error.message : error);
      process.exit(1);
    }
  }

  private async promptForOptions(): Promise<CLIOptions> {
    const baseQuestions = [
      {
        type: 'input',
        name: 'url',
        message: 'Enter the application URL:',
        validate: (input: string) => {
          if (!input.trim()) return 'URL is required';
          if (!input.startsWith('http')) return 'URL must start with http:// or https://';
          return true;
        }
      },
      {
        type: 'number',
        name: 'maxPages',
        message: 'How many pages to scan? (default: 3):',
        default: 3,
        validate: (input: number) => {
          if (input < 1 || input > 10) return 'Please enter a number between 1 and 10';
          return true;
        }
      },
      {
        type: 'list',
        name: 'provider',
        message: 'Choose AI provider:',
        choices: [
          { name: 'Anthropic Claude (Recommended)', value: 'anthropic' },
          { name: 'OpenAI GPT', value: 'openai' },
          { name: 'GLM (Zhipu AI)', value: 'glm' },
          { name: 'KIMI (Moonshot AI)', value: 'kimi' },
          { name: 'OpenRouter (Multi-provider)', value: 'openrouter' }
        ],
        default: 'anthropic'
      }
    ];

    const baseAnswers = await inquirer.prompt(baseQuestions);

    // Handle OpenRouter model selection
    let openRouterModel: string | undefined;
    if (baseAnswers.provider === 'openrouter') {
      const useCustomModel = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'useCustom',
          message: 'Do you want to enter a custom OpenRouter model ID?',
          default: false
        }
      ]);

      if (useCustomModel.useCustom) {
        const customModel = await inquirer.prompt([
          {
            type: 'input',
            name: 'modelId',
            message: 'Enter OpenRouter model ID (e.g., anthropic/claude-3-haiku):',
            default: 'anthropic/claude-3-haiku'
          }
        ]);
        openRouterModel = customModel.modelId;
      } else {
        // Try to fetch available models
        const apiKey = process.env.OPENROUTER_API_KEY;
        if (apiKey) {
          console.log('\n📡 Fetching available OpenRouter models...');
          const models = await AIService.fetchOpenRouterModels(apiKey);
          
          if (models.length > 0) {
            const modelChoices = models.slice(0, 20).map(m => ({
              name: `${m.name} (${m.id})`,
              value: m.id
            }));
            
            const modelAnswer = await inquirer.prompt([
              {
                type: 'list',
                name: 'model',
                message: 'Select a model:',
                choices: [
                  ...modelChoices,
                  { name: 'Other (enter manually)', value: 'custom' }
                ],
                default: 'anthropic/claude-3-haiku'
              }
            ]);

            if (modelAnswer.model === 'custom') {
              const customModel = await inquirer.prompt([
                {
                  type: 'input',
                  name: 'modelId',
                  message: 'Enter OpenRouter model ID:',
                  default: 'anthropic/claude-3-haiku'
                }
              ]);
              openRouterModel = customModel.modelId;
            } else {
              openRouterModel = modelAnswer.model;
            }
          }
        }
        
        if (!openRouterModel) {
          openRouterModel = 'anthropic/claude-3-haiku';
          console.log('Using default model: anthropic/claude-3-haiku');
        }
      }
    }

    const apiKeyQuestion = await inquirer.prompt([
      {
        type: 'input',
        name: 'apiKey',
        message: `Enter your ${this.getProviderDisplayName(baseAnswers.provider)} API key (or press Enter to use env variable):`,
        default: ''
      }
    ]);

    return {
      url: baseAnswers.url.trim(),
      maxPages: baseAnswers.maxPages,
      provider: baseAnswers.provider,
      apiKey: apiKeyQuestion.apiKey || undefined,
      openRouterModel,
      outputDir: './output'
    };
  }

  private getProviderDisplayName(provider: AIProvider): string {
    const names: Record<AIProvider, string> = {
      'anthropic': 'Anthropic',
      'openai': 'OpenAI',
      'glm': 'GLM (Zhipu)',
      'kimi': 'KIMI (Moonshot)',
      'openrouter': 'OpenRouter'
    };
    return names[provider] || provider;
  }

  private async generateManual(options: CLIOptions): Promise<void> {
    console.log('\n📋 Starting manual generation...\n');

    // Initialize services
    console.log('1️⃣  Initializing browser...');
    await this.scraper.init();
    await this.screenshotService.init();

    try {
      // Discover pages
      console.log(`2️⃣  Discovering pages from ${options.url}...`);
      const pages = await this.scraper.discoverPages(options.url, options.maxPages);
      console.log(`   Found ${pages.length} pages\n`);

      if (pages.length === 0) {
        throw new Error('No pages found. Please check the URL and try again.');
      }

      // Initialize AI service
      console.log('3️⃣  Initializing AI service...');
      console.log(`   Provider: ${this.getProviderDisplayName(options.provider)}`);
      if (options.openRouterModel) {
        console.log(`   Model: ${options.openRouterModel}`);
      }
      
      const aiService = new AIService(
        options.apiKey, 
        options.provider,
        options.openRouterModel
      );

      // Process each page
      const sections: PDFSection[] = [];
      
      for (let i = 0; i < pages.length; i++) {
        const pageUrl = pages[i];
        console.log(`\n📄 Processing page ${i + 1}/${pages.length}: ${pageUrl}`);

        // Scrape page
        console.log('   Scraping content...');
        const pageData = await this.scraper.scrapePage(pageUrl);

        // Generate explanation
        console.log('   Generating explanation with AI...');
        const manualPage = await aiService.generateExplanation(pageData);

        // Capture screenshot
        console.log('   Capturing screenshot...');
        const screenshot = await this.screenshotService.captureScreenshot(
          pageUrl, 
          `page-${String(i + 1).padStart(3, '0')}`
        );

        sections.push({
          manualPage,
          fullPageImage: screenshot.fullPage,
          thumbnailImage: screenshot.thumbnail
        });
      }

      // Generate PDF
      console.log('\n📄 Generating PDF manual...');
      const pdfPath = await this.pdfGenerator.generateManual(
        sections,
        'Application User Manual',
        'Manual Book Generator'
      );

      console.log('\n✅ Manual generated successfully!');
      console.log(`\n📁 Output files:`);
      console.log(`   PDF: ${pdfPath}`);
      console.log(`   Screenshots: ./screenshots/`);

    } finally {
      // Cleanup
      await this.scraper.close();
      await this.screenshotService.close();
    }
  }
}