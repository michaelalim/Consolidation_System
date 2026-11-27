import { FinancialDataStore } from '../types/fs';

/**
 * Default financial data store starts empty so all divisions and years
 * begin with zero balances until encoded or imported by the user.
 */
export const BENCHMARK_FINANCIAL_DATA: FinancialDataStore = {};
