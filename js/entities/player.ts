import * as THREE from 'three';

export interface PlayerState {
  pos: THREE.Vector3;
  velY: number;
  onGround: boolean;
  groundY: number;
  yaw: number;
  pitch: number;
  walkSpeed: number;
  sprintSpeed: number;
  jumpForce: number;
  gravity: number;
  hp: number;
  maxHp: number;
  radius: number;
  stepTimer: number;
}

export const player: PlayerState = {
  pos: new THREE.Vector3(0, 1.6, 0),
  velY: 0,
  onGround: true,
  groundY: 1.6,
  yaw: 0,
  pitch: 0,
  walkSpeed: 5.0,
  sprintSpeed: 8.0,
  jumpForce: 6.5,
  gravity: 18,
  hp: 100,
  maxHp: 100,
  radius: 0.4,
  stepTimer: 0,
};
