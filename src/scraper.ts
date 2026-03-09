import { chromium, Browser, Page } from 'playwright';
import axios from 'axios';
import * as cheerio from 'cheerio';

export interface PageData {
  url: string;
  title: string;
  description: string;
  headings: string[];
  content: string;
  links: string[];
  buttons: string[];
  forms: string[];
}

export class WebScraper {
  private browser: Browser | null = null;

  async init(): Promise<void> {
    this.browser = await chromium.launch({ headless: true });
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  async scrapePage(url: string): Promise<PageData> {
    if (!this.browser) {
      throw new Error('Browser not initialized. Call init() first.');
    }

    const page = await this.browser.newPage();
    
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
      
      const title = await page.title();
      const html = await page.content();
      const $ = cheerio.load(html);

      // Extract page data
      const description = $('meta[name="description"]').attr('content') || 
                         $('meta[property="og:description"]').attr('content') || 
                         '';

      const headings: string[] = [];
      $('h1, h2, h3').each((_, elem) => {
        const text = $(elem).text().trim();
        if (text) headings.push(text);
      });

      const content = $('body').text().replace(/\s+/g, ' ').trim().substring(0, 5000);

      const links: string[] = [];
      $('a').each((_, elem) => {
        const href = $(elem).attr('href');
        const text = $(elem).text().trim();
        if (href && text && !href.startsWith('#')) {
          links.push(`${text} (${href})`);
        }
      });

      const buttons: string[] = [];
      $('button, input[type="submit"], input[type="button"], .btn').each((_, elem) => {
        const text = $(elem).text().trim() || $(elem).attr('value') || '';
        if (text) buttons.push(text);
      });

      const forms: string[] = [];
      $('form').each((_, form) => {
        const inputs: string[] = [];
        $(form).find('input, select, textarea').each((_, input) => {
          const type = $(input).attr('type') || 'text';
          const name = $(input).attr('name') || $(input).attr('placeholder') || '';
          if (name) inputs.push(`${name} (${type})`);
        });
        if (inputs.length > 0) {
          forms.push(inputs.join(', '));
        }
      });

      return {
        url,
        title,
        description,
        headings,
        content,
        links: links.slice(0, 20),
        buttons: buttons.slice(0, 10),
        forms
      };
    } finally {
      await page.close();
    }
  }

  async discoverPages(startUrl: string, maxPages: number = 5): Promise<string[]> {
    if (!this.browser) {
      throw new Error('Browser not initialized. Call init() first.');
    }

    const visited = new Set<string>();
    const toVisit = [startUrl];
    const pages: string[] = [];

    while (toVisit.length > 0 && pages.length < maxPages) {
      const url = toVisit.shift()!;
      
      if (visited.has(url)) continue;
      visited.add(url);

      try {
        const page = await this.browser.newPage();
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
        
        pages.push(url);

        // Find more links
        const links = await page.$$eval('a', anchors => 
          anchors.map(a => a.href).filter(href => href && !href.startsWith('#'))
        );

        for (const link of links) {
          const absoluteUrl = new URL(link, url).href;
          if (!visited.has(absoluteUrl) && absoluteUrl.startsWith(startUrl)) {
            toVisit.push(absoluteUrl);
          }
        }

        await page.close();
      } catch (error) {
        console.warn(`Failed to visit ${url}:`, error);
      }
    }

    return pages;
  }
}