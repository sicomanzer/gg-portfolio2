'use server';

import prisma from '@/lib/db';

export async function getPortfolio() {
    const portfolio = await prisma.portfolio.findFirst({
        include: {
            stocks: true,
        },
    });

    if (!portfolio) {
        // Create default portfolio
        return await prisma.portfolio.create({
            data: {
                totalCapital: 1000000,
                companyCount: 5,
                stocks: {
                    create: [],
                },
            },
            include: {
                stocks: true,
            },
        });
    }

    return portfolio;
}

export async function savePortfolio(portfolioId: string, totalCapital: number, companyCount: number, stocks: any[]) {
    // Update portfolio settings
    await prisma.portfolio.update({
        where: { id: portfolioId },
        data: {
            totalCapital,
            companyCount,
        },
    });

    // Transaction for stocks: Upsert or Delete + Create replacement?
    // Easiest is to delete all and recreate, or upsert.
    // Given the complexity of maintaining IDs for UI, upsert is better if ID exists.

    // Strategy: 
    // 1. Get existing IDs.
    // 2. Delete IDs not in the new list.
    // 3. Upsert the rest.

    const incomingIds = stocks.map((s) => s.id).filter((id) => id);

    await prisma.stock.deleteMany({
        where: {
            portfolioId,
            id: { notIn: incomingIds },
        },
    });

    for (const stock of stocks) {
        if (stock.id && !stock.id.startsWith('temp-')) {
            // Update
            await prisma.stock.update({
                where: { id: stock.id },
                data: {
                    symbol: stock.symbol,
                    latestPrice: stock.latestPrice,
                    pe: stock.pe,
                    pbv: stock.pbv,
                    de: stock.de,
                    roe: stock.roe,
                    beta: stock.beta,
                    eps: stock.eps,
                    dividendBaht: stock.dividendBaht,
                    yieldPercent: stock.yieldPercent,
                    growth: stock.growth,
                    requiredReturn: stock.requiredReturn,
                }
            });
        } else {
            // Create
            await prisma.stock.create({
                data: {
                    portfolioId,
                    symbol: stock.symbol,
                    latestPrice: stock.latestPrice,
                    pe: stock.pe,
                    pbv: stock.pbv,
                    de: stock.de,
                    roe: stock.roe,
                    beta: stock.beta,
                    eps: stock.eps,
                    dividendBaht: stock.dividendBaht,
                    yieldPercent: stock.yieldPercent,
                    growth: stock.growth,
                    requiredReturn: stock.requiredReturn,
                }
            });
        }
    }

    return await getPortfolio();
}
