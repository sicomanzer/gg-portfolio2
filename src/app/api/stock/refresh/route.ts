import { NextResponse } from 'next/server';
import { getStockData } from '@/lib/stock-service';

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { symbol } = body;

        if (!symbol) {
            return NextResponse.json({ error: 'Symbol is required' }, { status: 400 });
        }

        const data = await getStockData(symbol);
        return NextResponse.json(data);
    } catch (error) {
        console.error('Error fetching stock data:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
