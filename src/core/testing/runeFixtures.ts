/** Three small runes in the shape of the chain's sheets, line endings and header oddities included. */

import type { RuneSheets } from '../common';

const sheet = (...lines: readonly string[]): string => lines.join('\r\n');

/**
 * - 10001: a stat rune of grade 2, three levels, coefficient 1, world boss only.
 * - 10051: a skill rune of grade 9, two levels, coefficient 500, everywhere; level 2 costs NCG.
 * - 10035: a stat rune of grade 4, one level, coefficient 10, adventure and arena.
 */
export const RUNE_SHEETS: RuneSheets = {
  runeCsv: sheet(
    'c,_name,ticker',
    '10001,Fenrir HP Rune,RUNESTONE_FENRIR1',
    '10051,Mjolnir,RUNESTONE_MJOLNIR',
    '10035,CRI Rune,RUNESTONE_CRI ',
    '',
  ),
  listCsv: sheet(
    'id,_name,grade,rune_type,required_level,use_place,bonus_coef',
    '10001,Fenrir HP Rune,2,1,1,4,1',
    '10051,Thor  Mjolnir,9,2,1,7,500',
    '10035,CRI Rune,4,1,1,3,10',
  ),
  optionCsv: sheet(
    'rune_id,level,total_cp,stat_type_1,value_1,value_type_1,stat_type_2,value_2,value_type_2,' +
      'stat_type_3,value_3,value_type3,skillId,cooldown,chance,skill_value,skill_stat_ratio,' +
      'skill_value_type,stat_reference_type,buff_duration',
    '10001,1,700,HP,1000,Add,,,,,,,,,,,,,,',
    '10001,2,1400,HP,2000,Add,NONE,,,,,,,,,,,,,',
    '10001,3,2100,HP,3000,Add,,,,,,,,,,,,,,',
    '10051,1,15742396,ATK,1184221,Add,SPD,1102692,Add,,,,700015,20,30,-40,Add,NONE,Caster,8',
    '10051,2,16214659,ATK,1219747,Add,SPD,1135772,Add,,,,700015,19,32,-0.5,Add,NONE,Caster,8',
    '10035,1,70000,CRI,3,Add,,,,,,,,,,,,,,',
  ),
  costCsv: sheet(
    'id,level_start,level_end,rune_stone_quantity,crystal_quantity,ncg_quantity,level_up_success_rate',
    '10001,1,1,400,2000,0,10000',
    '10001,2,3,60,3000,0,10000',
    '10051,1,1,100,0,0,10000',
    '10051,2,2,200,5000,3,10000',
    '10035,1,1,10,100,0,10000',
  ),
  bonusCsv: sheet('id,rune_level,bonus', '1,1,30000', '2,2034,46', '3,4068,34'),
};
