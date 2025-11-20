import { GoogleGenAI } from "@google/genai";
import { AnalysisResultData, WatchlistItem, GroundingMetadata } from "../types";

export const analyzeChartImage = async (
  base64Image: string, 
  buyPrice?: string, 
  quantity?: string
): Promise<AnalysisResultData> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const modelId = 'gemini-2.5-flash'; 
  
  let positionContext = "";
  if (buyPrice && quantity) {
    positionContext = `
    MY POSITION CONTEXT:
    I currently own ${quantity} shares of this stock at an average price of ${buyPrice}.
    
    CRITICAL INSTRUCTION:
    Based on the chart technicals, give me specific advice on my position. 
    - Should I sell now?
    - Should I hold?
    - Should I buy more (average down/pyramid up)?
    - Calculate my current potential profit/loss based on the visible current price.
    `;
  }

  const prompt = `
    You are an expert technical analyst specializing in day trading on the EGX30.
    Analyze the provided candlestick chart screenshot. 
    
    ${positionContext}
    
    Please provide a structured analysis covering:
    1. Current Trend (Bullish/Bearish/Sideways)
    2. Key Support and Resistance Levels
    3. Candlestick Patterns identified
    4. Volume analysis if visible
    
    VERDICT:
    Provide a clear signal: BUY, SELL, or WAIT.
    
    Recommended Trade Setup:
    - Entry Price (if buying new)
    - Stop Loss
    - Take Profit Targets (TP1, TP2)
    - Risk/Reward Ratio estimate.
    
    Keep the tone professional and direct.
  `;

  try {
    const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');

    const response = await ai.models.generateContent({
      model: modelId,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png', 
              data: cleanBase64,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        temperature: 0.4, 
      }
    });

    return {
      text: response.text || "No analysis generated.",
      timestamp: Date.now(),
      sentimentScore: calculatePseudoSentiment(response.text || "")
    };
  } catch (error: any) {
    console.error("Error analyzing image:", error);
    throw new Error(error.message || "Failed to analyze image");
  }
};

export const analyzeStockSymbol = async (symbol: string, includeHistory: boolean = false): Promise<AnalysisResultData> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelId = 'gemini-2.5-flash';

  let prompt = `
    I need a real-time intraday trading analysis for "${symbol}" on the EGX30 (Egyptian Exchange) for today.
    
    Use Google Search to find the latest price action, volume, and news from today.
    
    Based on the gathered data:
    1. What is the current intraday trend?
    2. Are there any breaking news affecting this stock?
    3. Provide a technical analysis summary based on available data points.
  `;

  if (includeHistory) {
    prompt += `
    4. **Historical Data**: Please search for and present a table of the last 5 trading days (Date, Open, High, Low, Close, Volume). Format this as a Markdown table.
    `;
  }

  prompt += `
    VERDICT:
    BUY, SELL, or WAIT for a day trade.
    Include suggested Entry, Stop Loss, and Take Profit levels if the data supports a trade.
  `;

  const tools = [{ googleSearch: {} }];

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        tools: tools,
        temperature: 0.3,
      },
    });

    return {
      text: response.text || "No analysis generated.",
      groundingMetadata: response.candidates?.[0]?.groundingMetadata as any,
      timestamp: Date.now(),
      sentimentScore: calculatePseudoSentiment(response.text || "")
    };
  } catch (error: any) {
    console.error("Error analyzing symbol:", error);
    throw new Error(error.message || "Failed to analyze symbol");
  }
};

export const predictNextOpen = async (symbol: string): Promise<AnalysisResultData> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelId = 'gemini-2.5-flash';

  const prompt = `
    Analyze the latest trading session close for "${symbol}" on the EGX30.
    Use Google Search to find today's Closing Price, Last Price, and any After-Hours news or general market sentiment for the EGX30 index.
    
    Based on the closing momentum (Close vs High/Low) and global market context:
    **Predict the likely Opening Price for the next trading session.**
    
    Output format:
    *   **Last Close**: [Price]
    *   **Predicted Open**: [Price Range]
    *   **Reasoning**: Brief explanation based on momentum/news.
    *   **Gap Prediction**: Gap Up, Gap Down, or Flat?
  `;

  const tools = [{ googleSearch: {} }];

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        tools: tools,
        temperature: 0.4,
      },
    });

    return {
      text: response.text || "No prediction generated.",
      groundingMetadata: response.candidates?.[0]?.groundingMetadata as any,
      timestamp: Date.now(),
      sentimentScore: calculatePseudoSentiment(response.text || "")
    };
  } catch (error: any) {
    console.error("Error predicting open:", error);
    throw new Error(error.message || "Failed to predict open");
  }
};

export const scanMarket = async (): Promise<AnalysisResultData> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelId = 'gemini-2.5-flash';

  const prompt = `
    Act as a day trading scanner for the Egyptian Exchange (EGX30).
    Use Google Search to find the top performing and most active stocks on the EGX30 TODAY.
    
    TASK: Identify exactly **4** specific stock choices that are excellent for Intraday Trading right now.
    
    Output the data STRICTLY as a valid JSON array of objects. Do not use Markdown code blocks or any other text.
    
    Required JSON Format:
    [
      {
        "symbol": "TICKER",
        "price": "10.50",
        "signal": "BUY",
        "entry": "10.40",
        "exit": "10.80",
        "stopLoss": "10.20",
        "reason": "Very brief reason (e.g. Volume breakout)"
      }
    ]
  `;

  const tools = [{ googleSearch: {} }];

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        tools: tools,
        temperature: 0.3,
      },
    });

    return {
      text: response.text || "No market data found.",
      groundingMetadata: response.candidates?.[0]?.groundingMetadata as any,
      timestamp: Date.now(),
      sentimentScore: 60
    };
  } catch (error: any) {
    console.error("Error scanning market:", error);
    throw new Error(error.message || "Failed to scan market");
  }
};

export const suggestScalpingStocks = async (): Promise<AnalysisResultData> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelId = 'gemini-2.5-flash';

  const prompt = `
    Act as a professional day trading strategist for the Egyptian Exchange (EGX30).
    
    TASK: Identify stocks suitable for SCALPING today with a target of netting 1% profit per trade.
    
    STEPS:
    1. Search for the top 5 most active or volatile stocks on the EGX30 *today*.
    2. For these stocks, search for and analyze the price action (Open vs Close) over the **last 5 trading days**. Look for consistent daily ranges that allow for a 1% move.
    3. Select the best 3 candidates that show high probability for a quick scalping trade today.
    
    OUTPUT format for each stock:
    *   **SYMBOL**: [Ticker]
    *   **5-Day Analysis**: Brief summary of the open/close volatility over the last week.
    *   **Strategy**: Why this is good for scalping today.
    *   **Scalp Setup**:
        *   Entry Zone: [Price]
        *   Target (+1%): [Price]
        *   Stop Loss: [Price]

    Ensure the data is real-time or as recent as possible from search results.
  `;

  const tools = [{ googleSearch: {} }];

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        tools: tools,
        temperature: 0.4, 
      },
    });

    return {
      text: response.text || "No scalping suggestions found.",
      groundingMetadata: response.candidates?.[0]?.groundingMetadata as any,
      timestamp: Date.now(),
      sentimentScore: 75 
    };
  } catch (error: any) {
    console.error("Error suggesting scalps:", error);
    throw new Error(error.message || "Failed to generate suggestions");
  }
};

export const updateWatchlistPrices = async (symbols: string[]): Promise<WatchlistItem[]> => {
  if (symbols.length === 0) return [];
  
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelId = 'gemini-2.5-flash';
  
  const prompt = `
    Find the latest market price and today's percentage change for these EGX30 (Egyptian Exchange) stocks: ${symbols.join(', ')}.
    
    Output the data in this exact text format, one line per stock:
    SYMBOL | PRICE | CHANGE
    
    Example:
    COMI | 52.00 | +1.5%
    ESRS | 24.10 | -0.2%
    
    If a stock is not found, output: SYMBOL | N/A | N/A
    Do not add any other text or markdown.
  `;

  const tools = [{ googleSearch: {} }];

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        tools: tools,
        temperature: 0.1,
      },
    });

    const lines = (response.text || "").split('\n');
    const updates: WatchlistItem[] = [];

    lines.forEach(line => {
      const parts = line.split('|').map(s => s.trim());
      if (parts.length >= 3) {
        if (parts[0] !== 'SYMBOL' && parts[0].length > 0) {
           updates.push({
             symbol: parts[0],
             price: parts[1],
             change: parts[2],
             lastUpdated: Date.now()
           });
        }
      }
    });

    return symbols.map(sym => {
      const found = updates.find(u => u.symbol.toUpperCase() === sym.toUpperCase());
      return found || { symbol: sym, price: "N/A", change: "N/A", lastUpdated: Date.now() };
    });

  } catch (error: any) {
    console.error("Error updating watchlist:", error);
    return symbols.map(sym => ({ symbol: sym, price: "N/A", change: "N/A", lastUpdated: Date.now() }));
  }
};

const calculatePseudoSentiment = (text: string): number => {
  const lower = text.toLowerCase();
  let score = 50;
  if (lower.includes('buy') || lower.includes('bullish')) score += 25;
  if (lower.includes('strong buy')) score += 15;
  if (lower.includes('sell') || lower.includes('bearish')) score -= 25;
  if (lower.includes('strong sell')) score -= 15;
  if (lower.includes('positive')) score += 10;
  if (lower.includes('negative')) score -= 10;
  return Math.max(0, Math.min(100, score));
};