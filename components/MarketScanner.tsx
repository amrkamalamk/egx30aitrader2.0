import React, { useState } from 'react';
import { Loader2, Target, Crosshair, ExternalLink } from 'lucide-react';
import { scanMarket, suggestScalpingStocks } from '../services/geminiService';
import AnalysisResult from './AnalysisResult';
import { AnalysisResultData, GroundingChunk } from '../types';
import clsx from 'clsx';

const MarketScanner: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResultData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanType, setScanType] = useState<'scan' | 'scalp' | null>(null);

  const handleScan = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setScanType('scan');
    
    try {
      const data = await scanMarket();
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Scan failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSuggest = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setScanType('scalp');

    try {
      const data = await suggestScalpingStocks();
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Suggestion failed.");
    } finally {
      setLoading(false);
    }
  };

  const renderScanResult = () => {
    if (!result) return null;

    // Only try to render the table if it's a 'scan' type
    if (scanType !== 'scan') {
      return <AnalysisResult result={result} />;
    }

    // Attempt to parse JSON for the table
    let scanData: any[] = [];
    try {
      // Extract JSON array if wrapped in text or markdown
      const jsonStr = result.text.match(/\[[\s\S]*\]/)?.[0] || "";
      scanData = JSON.parse(jsonStr);
    } catch (e) {
      // Fallback to text if JSON parsing fails
      console.warn("Failed to parse scan data as JSON, falling back to text.", e);
      return <AnalysisResult result={result} />;
    }

    if (!Array.isArray(scanData) || scanData.length === 0) {
      return <AnalysisResult result={result} />;
    }

    return (
      <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden shadow-xl backdrop-blur-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-700 text-xs uppercase tracking-wider text-slate-400">
                  <th className="p-4 font-semibold">Stock</th>
                  <th className="p-4 font-semibold">Price</th>
                  <th className="p-4 font-semibold">Signal</th>
                  <th className="p-4 font-semibold text-right">Entry</th>
                  <th className="p-4 font-semibold text-right">Exit</th>
                  <th className="p-4 font-semibold text-right">Stop Loss</th>
                  <th className="p-4 font-semibold hidden md:table-cell">Analysis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {scanData.map((item, idx) => {
                  const signal = item.signal || "";
                  const isBuy = signal.toUpperCase().includes('BUY');
                  const isSell = signal.toUpperCase().includes('SELL');
                  
                  return (
                    <tr key={idx} className="hover:bg-slate-700/30 transition-colors">
                      <td className="p-4 font-bold text-white">{item.symbol}</td>
                      <td className="p-4 font-mono text-slate-300">{item.price}</td>
                      <td className="p-4">
                        <span className={clsx(
                          "px-2 py-1 rounded text-xs font-bold",
                          isBuy && "bg-emerald-500/20 text-emerald-400",
                          isSell && "bg-rose-500/20 text-rose-400",
                          !isBuy && !isSell && "bg-slate-600/20 text-slate-300"
                        )}>
                          {item.signal || "N/A"}
                        </span>
                      </td>
                      <td className="p-4 text-right font-mono text-emerald-300">{item.entry}</td>
                      <td className="p-4 text-right font-mono text-blue-300">{item.exit}</td>
                      <td className="p-4 text-right font-mono text-rose-300">{item.stopLoss}</td>
                      <td className="p-4 text-sm text-slate-400 hidden md:table-cell max-w-xs truncate" title={item.reason}>
                        {item.reason}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Grounding Sources for Table View */}
        {result.groundingMetadata?.groundingChunks && result.groundingMetadata.groundingChunks.length > 0 && (
           <div className="mt-4 bg-slate-800/30 border border-slate-700/50 rounded-xl p-4">
             <h3 className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">Data Sources</h3>
             <div className="flex flex-wrap gap-3">
               {result.groundingMetadata.groundingChunks.map((chunk: GroundingChunk, idx: number) => (
                 chunk.web?.uri && (
                   <a 
                     key={idx}
                     href={chunk.web.uri} 
                     target="_blank" 
                     rel="noopener noreferrer"
                     className="flex items-center gap-1.5 text-blue-400 hover:text-blue-300 text-xs transition-colors bg-slate-800 px-2 py-1 rounded border border-slate-700 hover:border-blue-500/30"
                   >
                     <ExternalLink className="w-3 h-3" />
                     {chunk.web.title || "Source " + (idx + 1)}
                   </a>
                 )
               ))}
             </div>
           </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto">
       <div className="mb-8 text-center">
        <h2 className="text-3xl font-bold text-white mb-2">EGX30 Auto-Scan</h2>
        <p className="text-slate-400">AI-powered sweep of today's market for top trading opportunities.</p>
      </div>

      <div className="flex flex-wrap justify-center gap-4 mb-10">
        <button
          onClick={handleScan}
          disabled={loading}
          className="group relative inline-flex items-center justify-center px-8 py-4 font-semibold text-white transition-all duration-200 bg-emerald-600 font-pj rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-emerald-500 shadow-lg shadow-emerald-600/30"
        >
          {loading && scanType === 'scan' ? (
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
          ) : (
            <Crosshair className="w-6 h-6 mr-2 group-hover:rotate-90 transition-transform" />
          )}
          Get 4 Intraday Picks
        </button>

        <button
          onClick={handleSuggest}
          disabled={loading}
          className="group relative inline-flex items-center justify-center px-8 py-4 font-semibold text-white transition-all duration-200 bg-blue-600 font-pj rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-500 shadow-lg shadow-blue-600/30"
        >
          {loading && scanType === 'scalp' ? (
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
          ) : (
            <Target className="w-6 h-6 mr-2" />
          )}
          Suggest Scalps (1% Target)
        </button>
      </div>

      {error && (
         <div className="max-w-xl mx-auto mb-8 p-4 bg-rose-900/20 border border-rose-900/50 rounded-lg text-rose-200 text-center">
           {error}
         </div>
      )}

      {!result && !loading && (
         <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center opacity-50 mt-12">
            <div className="p-6 border border-slate-700 rounded-xl bg-slate-800/30">
                <div className="text-4xl mb-2">🚀</div>
                <h3 className="text-slate-300 font-medium">Top Gainers</h3>
            </div>
            <div className="p-6 border border-slate-700 rounded-xl bg-slate-800/30">
                <div className="text-4xl mb-2">🎯</div>
                <h3 className="text-slate-300 font-medium">Exact Entries</h3>
            </div>
            <div className="p-6 border border-slate-700 rounded-xl bg-slate-800/30">
                <div className="text-4xl mb-2">⚡</div>
                <h3 className="text-slate-300 font-medium">Quick Exits</h3>
            </div>
         </div>
      )}

      {result && renderScanResult()}
    </div>
  );
};

export default MarketScanner;