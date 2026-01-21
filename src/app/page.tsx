import { getPortfolio } from "@/actions/portfolio";
import PortfolioManager from "@/components/portfolio-manager";

export const dynamic = 'force-dynamic';

export default async function Home() {
  const initialData = await getPortfolio();

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-900 p-8">
      <div className="max-w-[1600px] mx-auto space-y-8">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Dividend Stock Portfolio Valuation
          </h1>
        </div>
        <PortfolioManager initialData={initialData} />
      </div>
    </main>
  );
}
