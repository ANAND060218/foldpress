declare module "page-flip/dist/js/page-flip.module.js" {
  export class PageFlip {
    constructor(el: HTMLElement, config: Record<string, unknown>);
    loadFromHTML(nodes: NodeListOf<HTMLElement>): void;
    on(name: string, handler: (event: { data: number }) => void): void;
    flipNext(): void;
    flipPrev(): void;
    turnToPage(i: number): void;
    destroy(): void;
  }
}
