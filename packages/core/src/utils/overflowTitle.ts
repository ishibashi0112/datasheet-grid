// 追加(1.7.0 の実アプリの点検 S1-02 / S4-01 / S5-05): select エディタの一覧の候補の名前や補足が切れているときだけ、ポインタを
//   乗せたときに全文を title で出します(切れていなければ外す)。切れているかは乗せた時点で測ります(描くときに全部の候補を
//   測らない)。候補の中に部品(名前と補足の span)があれば、それぞれの文字を空白でつないだものを出します。
export const revealOverflowTitle = (option: HTMLElement): void => {
  const parts = Array.from(option.children) as HTMLElement[];
  const targets = parts.length > 0 ? parts : [option];
  const overflow = targets.some((element) => element.scrollWidth > element.clientWidth);
  if (overflow) {
    option.title = targets.map((element) => (element.textContent ?? '').trim()).join(' ');
  } else {
    option.removeAttribute('title');
  }
};