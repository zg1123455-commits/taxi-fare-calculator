function units(value, digits, max) {
  const s = String(value).trim()
  if (!new RegExp('^\\d{1,6}(?:\\.\\d{1,'+digits+'})?$').test(s) || Number(s)>max)
    throw Error('请检查输入范围和小数位数')
  return Math.round(Number(s)*10**digits)
}

// 单价用分，里程用米，最后一次四舍五入到分。
export function fare(km, base, included, rate) {
  const meters = units(km,3,99999)
  const start = units(base,2,9999)
  const extra = Math.max(0,meters-units(included,3,99999))
  const surcharge = Math.round(extra*units(rate,2,9999)/1000)
  return {meters,start,extra,surcharge,total:start+surcharge}
}
