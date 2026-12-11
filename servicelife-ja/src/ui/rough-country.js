// Values that differ by country, in one place (仕様書/国別の接続方法.md): the first day of the week
// (0 = Sunday, 1 = Monday) and the month the financial year begins (0 = January). The business's country
// comes from 設定「会社情報」 (its currency, until the company has a country of its own).
import {companySnapshot} from './rough-settings-view.js';
const RULES={AU:{weekStart:1,fyStart:6}};
const COUNTRY_OF_CURRENCY={AUD:'AU'};
export const countryRule=key=>(RULES[COUNTRY_OF_CURRENCY[companySnapshot().currency]]||RULES.AU)[key];
