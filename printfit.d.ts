// PrintFit の型定義（UMD: script タグでは window.PrintFit、CommonJS では require('printfit')）
declare namespace PrintFit {
    interface Config {
        /** 用紙の大きさ。A3 A4 A5 A6 B4 B5 B6（JIS） hagaki letter legal、または "100x150"（mm）。既定は "A4" */
        size?: string;
        /** 用紙の向き。既定は "portrait" */
        orientation?: 'portrait' | 'landscape';
        /** 余白（mm）。数値、または "10 15" のような CSS の margin と同じ並び。既定は 12 */
        margin?: number | string;
        /** data-printfit-fit で縮小するときの下限（0.05〜1）。既定は 0.5 */
        minScale?: number;
        /** false にすると @page（用紙と余白）を出力しない。既定は true */
        page?: boolean;
        /** Content-Security-Policy の nonce。省略時は読み込んだ script タグの nonce を使う */
        nonce?: string | null;
    }

    interface Paper {
        width: number;
        height: number;
        /** [上, 右, 下, 左]（mm） */
        margin: [number, number, number, number];
        innerWidth: number;
        innerHeight: number;
        /** "210mm 297mm" */
        css: string;
    }

    interface EventDetail {
        /** 印刷範囲。ページ全体のときは null */
        target: Element | null;
        /** printfit:before / printfit:ready のときの用紙 */
        paper?: Paper;
    }

    interface Api {
        readonly version: string;
        /** 使える用紙の名前 */
        readonly sizes: string[];
        readonly config: Config;
        /** 設定を変える。PRINTFIT_CONFIG を読み込み前に置けないときに使う */
        configure(options: Config): Config;
        /** 範囲を印刷する。省略するとページ全体 */
        print(target?: string | Element | null): void;
        /** 印刷の準備だけを行う（PDF 化やテスト用）。戻すときは cleanup() */
        prepare(target?: string | Element | null): void;
        /** 準備で変えた画面を元に戻す */
        cleanup(): void;
        /** 準備中（印刷中）かどうか */
        isActive(): boolean;
        /** 用紙と余白から寸法を求める */
        paper(size?: string, margin?: number | string): Paper;
        /** 行数を1枚あたりの行数で分けた [開始, 終了] の並び */
        chunks(total: number, per: number, first?: number): Array<[number, number]>;
        /** {date} {time} {yyyy} {mm} {dd} {hh} {mi} などを差し込む */
        format(template: string, date: Date, extra?: Record<string, string | number>): string;
    }
}

declare const PrintFit: PrintFit.Api;
export = PrintFit;
export as namespace PrintFit;

declare global {
    interface Window {
        PRINTFIT_CONFIG?: PrintFit.Config;
    }
    interface DocumentEventMap {
        'printfit:before': CustomEvent<PrintFit.EventDetail>;
        'printfit:ready': CustomEvent<PrintFit.EventDetail>;
        'printfit:done': CustomEvent<PrintFit.EventDetail>;
    }
}
