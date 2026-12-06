export type Employee = {
  id: number;
  /** 部署 */
  dept: string;
  /** チーム(部署ごとに同じ名前のチームがある) */
  team: string;
  /** 役職 */
  role: string;
  /** 氏名 */
  name: string;
  /** 入社日 YYYY-MM-DD */
  joinedAt: string;
  /** 在籍 */
  active: boolean;
  /** 内線(4 桁) */
  ext: string;
  /** メモ */
  memo: string;
};
