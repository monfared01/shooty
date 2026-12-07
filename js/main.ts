import './ui/components';
import './core/lighting';
import './world/map';
import './models/weapons/viewmodel';
import './systems/input';
import './ui/hud';
import './ui/multiplayer';
import { showMenu } from './ui/hud';
import { animate } from './systems/loop';

showMenu();
animate();
