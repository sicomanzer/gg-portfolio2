'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { savePortfolio } from '@/actions/portfolio';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Loader2, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';

// Types
interface Stock {
    id: string; // generated temp id or real id
    symbol: string;
    latestPrice: number;
    pe: number;
    pbv: number;
    de: number;
    roe: number;
    beta: number;
    eps: number;
    dividendBaht: number;
    yieldPercent: number;
    growth: number;
    requiredReturn: number;
    payoutRatio?: number;
    loading?: boolean;
}

interface PortfolioManagerProps {
    initialData: any;
}

export default function PortfolioManager({ initialData }: PortfolioManagerProps) {
    const [totalCapital, setTotalCapital] = useState<number>(initialData.totalCapital);
    const [companyCount, setCompanyCount] = useState<number>(initialData.companyCount);
    const [stocks, setStocks] = useState<Stock[]>(initialData.stocks.map((s: any) => ({ ...s, loading: false })));
    const [loadingSave, setLoadingSave] = useState(false);

    // Calculations
    const moneyPerCompany = totalCapital / (companyCount || 1);

    // Helper to format numbers
    const formatNum = (num: number, decimals = 2) => num.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

    // Handlers
    const handleAddStock = () => {
        setStocks([...stocks, {
            id: `temp-${Date.now()}`,
            symbol: '',
            latestPrice: 0,
            pe: 0,
            pbv: 0,
            de: 0,
            roe: 0,
            beta: 0,
            eps: 0,
            dividendBaht: 0,
            yieldPercent: 0,
            growth: 3.0,
            requiredReturn: 9.0,
            loading: false,
        }]);
    };

    const handleDelete = (index: number) => {
        const newStocks = [...stocks];
        newStocks.splice(index, 1);
        setStocks(newStocks);
    };

    const updateStock = (index: number, field: keyof Stock, value: any) => {
        const newStocks = [...stocks];
        const stock = { ...newStocks[index] };

        // Logic for Two-way binding
        if (field === 'symbol') {
            stock.symbol = value.toUpperCase();
        } else {
            (stock as any)[field] = value;

            // Calculate Yield/Dividend/Price relationships
            if (field === 'yieldPercent' && stock.latestPrice > 0) {
                stock.dividendBaht = stock.latestPrice * (Number(value) / 100);
            } else if (field === 'dividendBaht' && stock.latestPrice > 0) {
                stock.yieldPercent = (Number(value) / stock.latestPrice) * 100;
            } else if (field === 'latestPrice') {
                // Keep Dividend Constant, Recalculate Yield
                if (stock.dividendBaht > 0) {
                    stock.yieldPercent = (stock.dividendBaht / Number(value)) * 100;
                }
            }
        }

        newStocks[index] = stock;
        setStocks(newStocks);
    };

    const fetchStockData = async (index: number) => {
        const symbol = stocks[index].symbol;
        if (!symbol) return;

        setStocks(prev => {
            const copy = [...prev];
            copy[index].loading = true;
            return copy;
        });

        try {
            const res = await fetch('/api/stock/refresh', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ symbol })
            });
            const data = await res.json();

            if (data && !data.error) {
                setStocks(prev => {
                    const copy = [...prev];
                    const s = copy[index];
                    s.latestPrice = data.price || s.latestPrice;
                    s.pe = data.pe || s.pe;
                    s.pbv = data.pbv || s.pbv;
                    s.de = data.de || s.de;
                    s.roe = data.roe || s.roe;
                    s.eps = data.eps || s.eps;
                    s.beta = data.beta || s.beta;
                    if (data.dividend) s.dividendBaht = data.dividend;
                    if (data.yield) s.yieldPercent = data.yield;
                    if (data.growth) s.growth = data.growth;
                    if (data.requiredReturn) s.requiredReturn = data.requiredReturn;
                    if (data.payoutRatio) s.payoutRatio = data.payoutRatio;

                    // Recalculate if only one updated? 
                    // Specifically if price updated, and dividend came from API, yield is consistent.

                    s.loading = false;
                    return copy;
                });
            }
        } catch (e) {
            console.error(e);
            setStocks(prev => {
                const copy = [...prev];
                copy[index].loading = false;
                return copy;
            });
        }
    };

    const handleSave = async () => {
        setLoadingSave(true);
        await savePortfolio(initialData.id, totalCapital, companyCount, stocks);
        setLoadingSave(false);
    };

    // DDM Calculation Helper
    const getDDM = (s: Stock) => {
        const g = s.growth;
        const r = s.requiredReturn;
        if (g >= r) return { val: 0, error: 'g >= r' };

        const d1 = s.dividendBaht * (1 + (g / 100));
        const fair = d1 / ((r - g) / 100);
        return { val: fair, error: null };
    };

    return (
        <div className="space-y-6">
            {/* Portfolio Setup */}
            <Card className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm border-slate-200 dark:border-slate-800">
                <CardHeader>
                    <CardTitle>Portfolio Settings</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-500">Total Capital (THB)</label>
                        <Input
                            type="number"
                            value={totalCapital}
                            onChange={(e) => setTotalCapital(Number(e.target.value))}
                            className="text-lg font-semibold"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-500">Number of Companies</label>
                        <Input
                            type="number"
                            value={companyCount}
                            onChange={(e) => setCompanyCount(Number(e.target.value))}
                            className="text-lg font-semibold"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-emerald-600">Money Per Company</label>
                        <div className="flex h-10 w-full items-center rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-lg font-bold text-emerald-700">
                            {formatNum(moneyPerCompany)}
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Main Table */}
            <div className="rounded-lg border bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-slate-100 dark:bg-slate-800 border-b">
                                <th className="p-3 text-center min-w-[100px]">Symbol</th>
                                <th className="p-3 text-center min-w-[100px]">Price</th>
                                <th className="p-3 text-center w-[80px]">P/E</th>
                                <th className="p-3 text-center w-[80px]">P/BV</th>
                                <th className="p-3 text-center w-[80px]">D/E</th>
                                <th className="p-3 text-center w-[80px]">ROE %</th>
                                <th className="p-3 text-center w-[80px]">EPS</th>
                                <th className="p-3 text-center min-w-[100px]">Div (฿)</th>
                                <th className="p-3 text-center min-w-[80px]">Yield %</th>
                                <th className="p-3 text-center min-w-[80px]">Payout %</th>
                                <th className="p-3 text-center min-w-[80px]">Growth</th>
                                <th className="p-3 text-center min-w-[80px]">Req Ret</th>
                                <th className="p-3 text-center min-w-[100px] bg-emerald-50 text-emerald-800 border-x border-emerald-100">DDM Price</th>
                                <th className="p-3 text-center min-w-[100px] bg-emerald-50 text-emerald-800 border-r border-emerald-100">MOS 30%</th>
                                <th className="p-3 text-center min-w-[100px] bg-emerald-50 text-emerald-800 border-r border-emerald-100">MOS 40%</th>
                                <th className="p-3 text-center min-w-[100px] bg-emerald-50 text-emerald-800 border-r border-emerald-100">MOS 50%</th>
                                <th className="p-3 text-center w-[100px]">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {stocks.map((stock, idx) => {
                                const { val: ddmPrice, error: ddmError } = getDDM(stock);
                                const mos30 = ddmPrice * 0.7;
                                const mos40 = ddmPrice * 0.6;
                                const mos50 = ddmPrice * 0.5;

                                const maxShares30 = mos30 > 0 ? Math.floor(moneyPerCompany / mos30) : 0;
                                const maxShares40 = mos40 > 0 ? Math.floor(moneyPerCompany / mos40) : 0;
                                const maxShares50 = mos50 > 0 ? Math.floor(moneyPerCompany / mos50) : 0;

                                // Payout Safety Check logic
                                const payout = stock.payoutRatio || 0;
                                let payoutColor = 'bg-emerald-100 text-emerald-700'; // Safe
                                if (payout <= 0 || payout > 100) payoutColor = 'bg-red-100 text-red-700';
                                else if (payout > 80) payoutColor = 'bg-yellow-100 text-yellow-700';
                                else if (payout === 0 && stock.dividendBaht > 0) payoutColor = 'bg-red-100 text-red-700'; // Dividend but no payout info? Suspicious or data missing

                                return (
                                    <tr key={stock.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="p-2">
                                            <div className="relative">
                                                <Input
                                                    value={stock.symbol}
                                                    onChange={(e) => updateStock(idx, 'symbol', e.target.value)}
                                                    onKeyDown={(e) => { if (e.key === 'Enter') fetchStockData(idx); }}
                                                    className="text-center font-bold uppercase"
                                                    placeholder="SYM"
                                                />
                                                {stock.loading && (
                                                    <div className="absolute right-2 top-2.5">
                                                        <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-2">
                                            <Input
                                                type="number"
                                                value={stock.latestPrice || ''}
                                                onChange={(e) => updateStock(idx, 'latestPrice', Number(e.target.value))}
                                                className="text-center"
                                            />
                                        </td>
                                        <td className="p-2 text-center text-slate-500">{formatNum(stock.pe)}</td>
                                        <td className="p-2 text-center text-slate-500">{formatNum(stock.pbv)}</td>
                                        <td className="p-2 text-center text-slate-500">{formatNum(stock.de)}</td>
                                        <td className="p-2 text-center text-slate-500">{formatNum(stock.roe)}%</td>
                                        <td className="p-2 text-center text-slate-500">{formatNum(stock.eps)}</td>
                                        <td className="p-2">
                                            <Input
                                                type="number"
                                                value={stock.dividendBaht}
                                                onChange={(e) => updateStock(idx, 'dividendBaht', Number(e.target.value))}
                                                className="text-center"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <Input
                                                type="number"
                                                value={stock.yieldPercent}
                                                onChange={(e) => updateStock(idx, 'yieldPercent', Number(e.target.value))}
                                                className="text-center"
                                            />
                                        </td>
                                        <td className="p-2 text-center">
                                            <div className={`px-2 py-1 rounded text-xs font-bold ${payoutColor}`}>
                                                {formatNum(payout)}%
                                            </div>
                                        </td>
                                        <td className="p-2">
                                            <Input
                                                type="number"
                                                value={stock.growth}
                                                onChange={(e) => updateStock(idx, 'growth', Number(e.target.value))}
                                                className="text-center"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <Input
                                                type="number"
                                                value={stock.requiredReturn}
                                                onChange={(e) => updateStock(idx, 'requiredReturn', Number(e.target.value))}
                                                className="text-center"
                                            />
                                        </td>
                                        {/* DDM Results */}
                                        <td className="p-2 bg-emerald-50/50 text-center font-bold text-emerald-700 border-x border-emerald-100">
                                            {ddmError ? <span className="text-red-500 text-xs">{ddmError}</span> : formatNum(ddmPrice)}
                                        </td>
                                        <td className="p-2 bg-emerald-50/50 text-center border-r border-emerald-100">
                                            <div className="font-bold text-slate-700">{formatNum(mos30)}</div>
                                            <div className="text-xs text-slate-500">{maxShares30.toLocaleString()} shares</div>
                                        </td>
                                        <td className="p-2 bg-emerald-50/50 text-center border-r border-emerald-100">
                                            <div className="font-bold text-slate-700">{formatNum(mos40)}</div>
                                            <div className="text-xs text-slate-500">{maxShares40.toLocaleString()} shares</div>
                                        </td>
                                        <td className="p-2 bg-emerald-50/50 text-center border-r border-emerald-100">
                                            <div className="font-bold text-slate-700">{formatNum(mos50)}</div>
                                            <div className="text-xs text-slate-500">{maxShares50.toLocaleString()} shares</div>
                                        </td>
                                        <td className="p-2 text-center">
                                            <div className="flex justify-center gap-1">
                                                <Button variant="ghost" size="icon" onClick={() => fetchStockData(idx)} title="Refresh Data">
                                                    <RefreshCw className="h-4 w-4" />
                                                </Button>
                                                <Button variant="ghost" size="icon" onClick={() => handleDelete(idx)} className="text-red-500 hover:text-red-600 hover:bg-red-50">
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="flex justify-between">
                <Button onClick={handleAddStock} variant="outline" className="gap-2">
                    <Plus className="h-4 w-4" /> Add Stock
                </Button>
                <Button onClick={handleSave} className="gap-2 bg-blue-600 hover:bg-blue-700 text-white" disabled={loadingSave}>
                    {loadingSave ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Portfolio
                </Button>
            </div>
        </div>
    );
}
