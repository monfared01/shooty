import { playTone, playNoise } from './audio';

export interface SoundBank {
  pistolShot: () => void;
  arShot: () => void;
  sniperShot: () => void;
  enemyShot: () => void;
  hit: () => void;
  kill: () => void;
  damage: () => void;
  reloadStart: () => void;
  reloadEnd: () => void;
  switchWeapon: () => void;
  step: () => void;
  enemyStep: () => void;
  jump: () => void;
  land: () => void;
  empty: () => void;
}

export const sounds: SoundBank = {
  pistolShot: () => {
    playNoise(0.08, 0.25, 3000);
    playTone(180, 0.08, 'square', 0.15);
    playTone(90, 0.12, 'sawtooth', 0.1);
  },
  arShot: () => {
    playNoise(0.06, 0.2, 4000);
    playTone(220, 0.06, 'square', 0.12);
    playTone(120, 0.1, 'sawtooth', 0.08);
  },
  sniperShot: () => {
    playNoise(0.25, 0.4, 1500);
    playTone(110, 0.25, 'sawtooth', 0.25);
    playTone(55, 0.4, 'square', 0.2);
  },
  enemyShot: () => {
    playNoise(0.07, 0.15, 2500);
    playTone(150, 0.07, 'square', 0.08);
  },
  hit: () => {
    playTone(800, 0.05, 'square', 0.12);
    playTone(1200, 0.05, 'sine', 0.08);
  },
  kill: () => {
    playTone(400, 0.1, 'square', 0.15);
    playTone(600, 0.1, 'sine', 0.12);
    playTone(900, 0.15, 'sine', 0.1);
  },
  damage: () => {
    playNoise(0.15, 0.2, 800);
    playTone(80, 0.2, 'sawtooth', 0.15);
  },
  reloadStart: () => {
    playNoise(0.06, 0.15, 2000);
    playTone(300, 0.06, 'square', 0.1);
  },
  reloadEnd: () => {
    playNoise(0.05, 0.18, 3000);
    playTone(500, 0.08, 'square', 0.12);
    playTone(700, 0.05, 'sine', 0.1);
  },
  switchWeapon: () => {
    playNoise(0.05, 0.12, 2500);
    playTone(350, 0.08, 'square', 0.1);
  },
  step: () => {
    playNoise(0.04, 0.06, 400);
  },
  enemyStep: () => {
    playNoise(0.05, 0.04, 350);
  },
  jump: () => {
    playTone(400, 0.1, 'sine', 0.1);
  },
  land: () => {
    playNoise(0.08, 0.12, 500);
  },
  empty: () => {
    playTone(200, 0.05, 'square', 0.08);
  },
};
