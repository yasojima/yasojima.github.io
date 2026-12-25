// Values that differ by country, in one place (仕様書/国別の接続方法.md): the first day of the week
// (0 = Sunday, 1 = Monday), the month the financial year begins (0 = January), and the order of a date written in
// numbers only (dateOrder: 'dm' = 5/12 is 5 December, as Australia writes it, 「日・月・年の順」 7. 書き方; 'md' = 12/5, as Japan), the country code of its phone numbers (dial),
// what is dialled before one from there (abroad) and how many digits a number has without its 0 (local). The business's country
// comes from 設定「会社情報」 (its currency, until the company has a country of its own).
import {companySnapshot} from './rough-settings-view.js';
const RULES={AU:{weekStart:1,fyStart:6,dateOrder:'dm',dial:'61',abroad:'0011',local:[9]},JP:{weekStart:1,fyStart:3,dateOrder:'md',dial:'81',abroad:'010',local:[9,10]}};
const COUNTRY_OF_CURRENCY={AUD:'AU',JPY:'JP'};
export const countryRule=key=>(RULES[COUNTRY_OF_CURRENCY[companySnapshot().currency]]||RULES.AU)[key];
