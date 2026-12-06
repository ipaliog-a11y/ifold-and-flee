import type { GameState, LevelDef } from '../game/types';
import { LEVELS } from '../game/levels';

export interface HudHooks {
  onBegin: () => void;
  onFold: (id: string) => void;
  onUndo: () => void;
  onWait: () => void;
  onReset: () => void;
  onMute: () => void;
  onMotion: () => void;
  onNext: () => void;
  onRetry: () => void;
  onLevel: (index: number) => void;
  onHint: () => void;
  onCoachHide: () => void;
  onHelp: (open: boolean) => void;
}

export class Hud {
  private readonly noteEl: HTMLElement;
  private readonly coachEl: HTMLElement;
  private readonly coachText: HTMLElement;
  private readonly kickerEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly blurbEl: HTMLElement;
  private readonly turnEl: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly foldsEl: HTMLElement;
  private readonly titleScreen: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly modalKicker: HTMLElement;
  private readonly modalTitle: HTMLElement;
  private readonly modalBody: HTMLElement;
  private readonly stamp: HTMLElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly retryBtn: HTMLButtonElement;
  private readonly helpEl: HTMLElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly motionBtn: HTMLButtonElement;
  private readonly levelButtons: HTMLButtonElement[] = [];
  private foldButtons: HTMLButtonElement[] = [];
  helpOpen = false;

  constructor(
    root: HTMLElement,
    private readonly hooks: HudHooks,
  ) {
    root.innerHTML = `
      <header class="top">
        <div class="slip title-slip">
          <p class="kicker">Pop-up stealth</p>
          <h1>Fold &amp; Flee</h1>
        </div>
        <div class="slip level-slip">
          <p class="kicker" data-kicker></p>
          <h2 data-level-title></h2>
          <p class="blurb" data-blurb></p>
          <div class="sheets" data-sheets></div>
        </div>
        <div class="slip turn-slip">
          <p class="kicker">Turn</p>
          <h2 data-turn>0</h2>
          <p data-status-label>In play</p>
        </div>
      </header>
      <div class="slip coach" data-coach>
        <p data-coach-text></p>
        <button class="tab" type="button" data-coach-hide>Hide</button>
      </div>
      <p class="note" data-note aria-live="polite"></p>
      <div class="toolbar">
        <div class="folds" data-folds></div>
        <button class="tab" type="button" data-wait>Wait</button>
        <button class="tab" type="button" data-undo>Undo</button>
        <button class="tab" type="button" data-reset>Reset</button>
        <button class="tab" type="button" data-hint>Hint</button>
        <button class="tab" type="button" data-help-open>How</button>
        <button class="tab" type="button" data-mute>Sound on</button>
        <button class="tab" type="button" data-motion>Springs</button>
      </div>
      <div class="scrim" data-title>
        <article class="sheet title-card">
          <p class="kicker">A pop-up stealth puzzle</p>
          <h2>Fold &amp; Flee</h2>
          <p class="deck">Fold the streets of a paper town, then walk a courier past the guards to the post slot.</p>
          <ol class="rules">
            <li>A brass hinge is one sheet. It can lie on only one of its two squares.</li>
            <li>Each turn, fold a sheet, step one square, or wait.</li>
            <li>Guards look only straight ahead. Red chevrons are the line they see.</li>
            <li>Undo if a fold goes wrong. The slot wins the moment you step on it.</li>
          </ol>
          <div class="sheet-actions">
            <button class="tab primary" type="button" data-begin>Open the diorama</button>
          </div>
          <p class="colophon">Look after the MIT papercraft principles by Shikhar.</p>
        </article>
      </div>
      <div class="scrim" data-modal hidden>
        <article class="sheet">
          <div class="modal-head">
            <div>
              <p class="kicker" data-modal-kicker></p>
              <h2 data-modal-title></h2>
              <p class="deck" data-modal-body></p>
            </div>
            <div class="stamp" data-stamp>Delivered</div>
          </div>
          <div class="modal-actions">
            <button class="tab primary" type="button" data-next>Next sheet</button>
            <button class="tab" type="button" data-retry>Retry</button>
            <button class="tab" type="button" data-modal-undo>Undo</button>
          </div>
        </article>
      </div>
      <div class="scrim" data-help hidden>
        <article class="sheet">
          <p class="kicker">Hands on the paper</p>
          <h2>How to fold</h2>
          <ul class="rules">
            <li>Click a brass hinge, its empty socket, or a Fold button. Keys 1–3 fold the sheets in order. F folds the selected hinge. Q and E change the selection.</li>
            <li>Arrows or WASD step. Tap a neighbouring square to step. Space waits.</li>
            <li>Z or Backspace undoes a turn, including a capture. R resets the sheet.</li>
            <li>M mutes. N toggles springy hinges and the calmer motion.</li>
          </ul>
          <button class="tab primary" type="button" data-help-close>Back to the sheet</button>
        </article>
      </div>
    `;

    const must = <T extends Element>(selector: string) => {
      const node = root.querySelector(selector);
      if (!node) throw new Error(`Missing ${selector}`);
      return node as T;
    };

    this.noteEl = must('[data-note]');
    this.coachEl = must('[data-coach]');
    this.coachText = must('[data-coach-text]');
    this.kickerEl = must('[data-kicker]');
    this.titleEl = must('[data-level-title]');
    this.blurbEl = must('[data-blurb]');
    this.turnEl = must('[data-turn]');
    this.statusEl = must('[data-status-label]');
    this.foldsEl = must('[data-folds]');
    this.titleScreen = must('[data-title]');
    this.modal = must('[data-modal]');
    this.modalKicker = must('[data-modal-kicker]');
    this.modalTitle = must('[data-modal-title]');
    this.modalBody = must('[data-modal-body]');
    this.stamp = must('[data-stamp]');
    this.nextBtn = must('[data-next]');
    this.retryBtn = must('[data-retry]');
    this.helpEl = must('[data-help]');
    this.muteBtn = must('[data-mute]');
    this.motionBtn = must('[data-motion]');

    const sheets = must<HTMLElement>('[data-sheets]');
    LEVELS.forEach((level, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tab';
      button.dataset.level = String(index);
      button.textContent = level.kicker;
      button.addEventListener('click', () => hooks.onLevel(index));
      sheets.append(button);
      this.levelButtons.push(button);
    });

    must<HTMLButtonElement>('[data-begin]').addEventListener('click', () => hooks.onBegin());
    must('[data-wait]').addEventListener('click', () => hooks.onWait());
    must('[data-undo]').addEventListener('click', () => hooks.onUndo());
    must('[data-modal-undo]').addEventListener('click', () => hooks.onUndo());
    must('[data-reset]').addEventListener('click', () => hooks.onReset());
    must('[data-retry]').addEventListener('click', () => hooks.onRetry());
    must('[data-next]').addEventListener('click', () => hooks.onNext());
    must('[data-hint]').addEventListener('click', () => hooks.onHint());
    must('[data-coach-hide]').addEventListener('click', () => {
      this.coachEl.hidden = true;
      hooks.onCoachHide();
    });
    must('[data-help-open]').addEventListener('click', () => this.setHelp(true));
    must('[data-help-close]').addEventListener('click', () => this.setHelp(false));
    this.muteBtn.addEventListener('click', () => hooks.onMute());
    this.motionBtn.addEventListener('click', () => hooks.onMotion());
  }

  begin(): void {
    this.titleScreen.hidden = true;
  }

  setHelp(open: boolean): void {
    this.helpOpen = open;
    this.helpEl.hidden = !open;
    this.hooks.onHelp(open);
    if (open) this.helpEl.querySelector('button')?.focus();
  }

  note(text: string): void {
    this.noteEl.textContent = text;
  }

  setAudio(muted: boolean): void {
    this.muteBtn.textContent = muted ? 'Sound off' : 'Sound on';
    this.muteBtn.setAttribute('aria-pressed', muted ? 'false' : 'true');
  }

  setMotion(reduced: boolean): void {
    this.motionBtn.textContent = reduced ? 'Calm' : 'Springs';
    this.motionBtn.setAttribute('aria-pressed', reduced ? 'false' : 'true');
    document.body.classList.toggle('calm', reduced);
  }

  showCoach(text: string): void {
    this.coachText.textContent = text;
    this.coachEl.hidden = false;
  }

  hideCoach(): void {
    this.coachEl.hidden = true;
  }

  render(level: LevelDef, state: GameState, selectedId: string | null): void {
    this.kickerEl.textContent = level.kicker;
    this.titleEl.textContent = level.title;
    this.blurbEl.textContent = level.blurb;
    this.turnEl.textContent = String(state.turn);
    const label = state.status === 'win' ? 'Delivered' : state.status === 'lose' ? (state.lose === 'caught' ? 'Caught' : 'Spotted') : 'In play';
    this.statusEl.textContent = label;
    this.statusEl.dataset.status = state.status;
    this.levelButtons.forEach((button, index) => {
      button.setAttribute('aria-pressed', index === level.index ? 'true' : 'false');
    });
    this.renderFolds(level, selectedId);
    this.renderModal(level, state);
  }

  private renderFolds(level: LevelDef, selectedId: string | null): void {
    if (this.foldButtons.length !== level.hinges.length || this.foldButtons.some((button, i) => button.dataset.fold !== level.hinges[i]?.id)) {
      this.foldsEl.replaceChildren();
      this.foldButtons = level.hinges.map((hinge, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'tab fold';
        button.dataset.fold = hinge.id;
        button.textContent = `Fold ${hinge.name}`;
        button.title = `Fold ${hinge.name} (key ${index + 1})`;
        button.addEventListener('click', () => this.hooks.onFold(hinge.id));
        this.foldsEl.append(button);
        return button;
      });
    }
    for (const button of this.foldButtons) {
      button.classList.toggle('is-selected', button.dataset.fold === selectedId);
    }
  }

  private renderModal(level: LevelDef, state: GameState): void {
    const open = state.status !== 'play';
    this.modal.hidden = !open;
    if (!open) return;
    if (state.status === 'win') {
      const last = level.index === LEVELS.length - 1;
      this.modalKicker.textContent = last ? 'The route is finished' : level.kicker;
      this.modalTitle.textContent = last ? 'All three letters are in the box.' : 'Delivered';
      this.modalBody.textContent = last
        ? `Sheet ${level.index + 1} took ${state.turn} turns. The diorama can open again from the first crease.`
        : `${level.title} took ${state.turn} turns. The next sheet is already creased.`;
      this.stamp.textContent = 'Delivered';
      this.nextBtn.hidden = false;
      this.nextBtn.textContent = last ? 'From the first sheet' : 'Next sheet';
      this.retryBtn.hidden = false;
    } else {
      this.modalKicker.textContent = state.lose === 'caught' ? 'Caught' : 'Spotted';
      this.modalTitle.textContent = state.lose === 'caught' ? 'A guard reaches your square.' : 'A guard has a clear line.';
      this.modalBody.textContent = 'Undo the last turn, or lay the sheet flat and try the crease again.';
      this.stamp.textContent = state.lose === 'caught' ? 'Caught' : 'Spotted';
      this.nextBtn.hidden = true;
    }
  }

  focusNext(): void {
    if (!this.modal.hidden) (this.nextBtn.hidden ? this.retryBtn : this.nextBtn).focus();
  }
}
