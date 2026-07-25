export const CAMPAIGN_SCHEMA_VERSION = 1;
export const CAMPAIGN_RULES_VERSION = 1;
export const CAMPAIGN_SCORING_VERSION = 1;
export const CAMPAIGN_ROSTER_VERSION = 1;

export const CAMPAIGN_SLOT_COUNT = 3;
export const CAMPAIGN_ROUND_COUNT = 4;
export const CAMPAIGN_FIELD_SIZE = 6;
export const CAMPAIGN_PLAYER_ID = 0;
export const CAMPAIGN_BOT_IDS = Object.freeze( [ 1001, 1002, 1003, 1004, 1005 ] );
export const CAMPAIGN_DRIVER_IDS = Object.freeze( [ CAMPAIGN_PLAYER_ID, ...CAMPAIGN_BOT_IDS ] );
export const CAMPAIGN_TRACK_IDS = Object.freeze( [
	'sprint-straight',
	'default',
	'default1',
	'default2',
] );

export const CAMPAIGN_POINTS_BY_POSITION = Object.freeze( [ 10, 7, 5, 3, 2, 1 ] );
export const CAMPAIGN_POST_PLAYER_FINISH_SECONDS = 10;

export const CAMPAIGN_DIFFICULTY_PRESETS = Object.freeze( [
	'campaign-default',
	'easy',
	'medium',
	'hard',
	'expert',
] );

export const CAMPAIGN_STATUSES = Object.freeze( {
	ACTIVE: 'active',
	COMPLETED_PENDING_ARCHIVE: 'completed-pending-archive',
	ARCHIVED: 'archived',
} );

export const CAMPAIGN_ROUND_STATUSES = Object.freeze( {
	LOCKED: 'locked',
	AVAILABLE: 'available',
	COMPLETED: 'completed',
} );

export const CAMPAIGN_FINISH_STATUSES = Object.freeze( {
	FINISHED: 'finished',
	CLASSIFIED: 'classified',
} );

export const CAMPAIGN_MEDALS = Object.freeze( {
	BRONZE: 'Bronze',
	SILVER: 'Silver',
	GOLD: 'Gold',
	AUTHOR: 'Author',
} );
