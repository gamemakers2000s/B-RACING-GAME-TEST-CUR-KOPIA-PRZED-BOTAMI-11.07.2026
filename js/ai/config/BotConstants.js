export const MAX_BOTS = 5;
export const BOT_ID_BASE = 1001;
export const PLAYER_VEHICLE_ID = 0;

export const BOT_TACTICAL_STATES = Object.freeze( {
	RACE: 'RACE',
	FOLLOW: 'FOLLOW',
	PREPARE_OVERTAKE: 'PREPARE_OVERTAKE',
	OVERTAKE_LEFT: 'OVERTAKE_LEFT',
	OVERTAKE_RIGHT: 'OVERTAKE_RIGHT',
	DEFEND: 'DEFEND',
	YIELD: 'YIELD',
	AVOID_COLLISION: 'AVOID_COLLISION',
	BYPASS_OBSTACLE: 'BYPASS_OBSTACLE',
	QUEUE_FOR_BYPASS: 'QUEUE_FOR_BYPASS',
	RETURN_TO_LINE: 'RETURN_TO_LINE',
	RECOVERY: 'RECOVERY',
} );

export const BOT_RECOVERY_STATES = Object.freeze( {
	NORMAL: 'NORMAL',
	SUSPECTED_STUCK: 'SUSPECTED_STUCK',
	BRAKE_AND_ASSESS: 'BRAKE_AND_ASSESS',
	REVERSE: 'REVERSE',
	REALIGN: 'REALIGN',
	RETURN_TO_PATH: 'RETURN_TO_PATH',
	HARD_RESET_REQUESTED: 'HARD_RESET_REQUESTED',
	COOLDOWN: 'COOLDOWN',
} );

export const SAFE_BOT_INPUT = Object.freeze( {
	throttle: 0,
	brake: 1,
	steer: 0,
	handbrake: false,
	resetRequest: false,
} );

export const BOT_INPUT_IDLE = Object.freeze( {
	throttle: 0,
	brake: 0,
	steer: 0,
	handbrake: false,
	resetRequest: false,
} );

export const BOT_MODEL_IDS = Object.freeze( [
	'vehicle-truck-green',
	'vehicle-truck-red',
	'vehicle-f1-blue',
	'vehicle-f1-yellow',
	'vehicle-f1-purple',
] );

export const BOT_REPLAY_VERSION = 1;
export const BOT_BUILD_VERSION = '1.2.0-bots.8';
export const BOT_HASH_VERSION = 2;
export const BOT_BENCHMARK_REPORT_VERSION = 7;
export const VEHICLE_COLLISION_RADIUS = 0.5;
export const CONTACT_CANDIDATE_CLASSES = Object.freeze( {
	SAFE: 'SAFE',
	CONTROLLED_CONTACT: 'CONTROLLED_CONTACT',
	FORBIDDEN: 'FORBIDDEN',
} );
export const PRESSURE_PHASES = Object.freeze( {
	NONE: 'NONE',
	APPROACH: 'APPROACH',
	CONTACT: 'CONTACT',
	CLEAR: 'CLEAR',
} );
export const PRESSURE_ABORT_REASONS = Object.freeze( {
	HEADING_LOSS: 'HEADING_LOSS',
	SPEED_LOSS: 'SPEED_LOSS',
	EDGE_RISK: 'EDGE_RISK',
	BUDGET_EXHAUSTED: 'BUDGET_EXHAUSTED',
	COLLISION_RISK: 'COLLISION_RISK',
	TARGET_ESCAPED: 'TARGET_ESCAPED',
	TARGET_RECOVERY: 'TARGET_RECOVERY',
	SELF_RECOVERY: 'SELF_RECOVERY',
	TIMEOUT: 'TIMEOUT',
} );
export const BOT_TRACK_SAMPLE_SPACING = 0.75;
export const BOT_TRACK_HALF_WIDTH = 3.2;
export const BOT_WORLD_SPEED_LIMIT = 18.0;
