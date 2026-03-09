import { chromium, Browser, Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

export interface ScreenshotData {
  url: string;
  fullPage: Buffer;
  thumbnail: Buffer;
}

export class ScreenshotService {
  private browser: Browser | null = null;
  private outputDir: string;

  constructor(outputDir: string = './screenshots') {
    this.outputDir = outputDir;
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
  }

  async init(): Promise<void> {
    this.browser = await chromium.launch({ headless: true });
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  async captureScreenshot(url: string, filename?: string): Promise<ScreenshotData> {
    if (!this.browser) {
      throw new Error('Browser not initialized. Call init() first.');
    }

    const page = await this.browser.newPage();
    
    try {
      // Set viewport to standard desktop size
      await page.setViewportSize({ width: 1920, height: 1080 });
      
      // Navigate to page
      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
      
      // Wait a bit for any animations to complete
      await page.waitForTimeout(2000);

      // Generate filename if not provided
      const safeFilename = filename || this.generateFilename(url);
      
      // Capture full page screenshot
      const fullPageBuffer = await page.screenshot({ 
        fullPage: true,
        type: 'png'
      });

      // Save full page screenshot
      const fullPagePath = path.join(this.outputDir, `${safeFilename}-full.png`);
      fs.writeFileSync(fullPagePath, fullPageBuffer);

      // Capture viewport screenshot (for thumbnail)
      const thumbnailBuffer = await page.screenshot({ 
        fullPage: false,
        type: 'png'
      });

      // Save thumbnail
      const thumbnailPath = path.join(this.outputDir, `${safeFilename}-thumb.png`);
      fs.writeFileSync(thumbnailPath, thumbnailBuffer);

      console.log(`✓ Screenshot captured: ${url}`);
      console.log(`  Full page: ${fullPagePath}`);
      console.log(`  Thumbnail: ${thumbnailPath}`);

      return {
        url,
        fullPage: fullPageBuffer,
        thumbnail: thumbnailBuffer
      };
    } finally {
      await page.close();
    }
  }

  async captureMultiple(urls: string[]): Promise<ScreenshotData[]> {
    const screenshots: ScreenshotData[] = [];
    
    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      const filename = `page-${String(i + 1).padStart(3, '0')}`;
      
      try {
        const screenshot = await this.captureScreenshot(url, filename);
        screenshots.push(screenshot);
      } catch (error) {
        console.error(`Failed to capture screenshot for ${url}:`, error);
      }
    }

    return screenshots;
  }

  private generateFilename(url: string): string {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname.replace(/\//g, '-').replace(/^-|-$/g, '') || 'home';
    const timestamp = Date.now();
    return `${pathname}-${timestamp}`;
  }

  getScreenshotPath(filename: string): string {
    return path.join(this.outputDir, filename);
  }
}