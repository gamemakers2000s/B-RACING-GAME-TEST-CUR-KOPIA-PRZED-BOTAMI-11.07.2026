import { describe, expect, it } from 'vitest';
import { BOT_TRACK_FIXTURES } from '../../fixtures/botTracks.js';
import { buildTrackNavigation } from '../../../js/ai/track/TrackNavigationBuilder.js';
import { parseTrackMap } from '../../../js/maps/TrackMap.js';

describe( 'bot track fixtures', () => {
	it.each( Object.entries( BOT_TRACK_FIXTURES ) )(
		'builds editor-format fixture %s without hand-authored waypoints',
		( _name, fixture ) => {
			const parsed = parseTrackMap( fixture );
			expect( parsed ).not.toBeNull();
			const track = buildTrackNavigation( parsed, { useCache: false } );
			expect( track.closed ).toBe( true );
			expect( track.length ).toBeGreaterThan( 20 );
			expect( track.points.every( ( point ) => (
				Number.isFinite( point.position.x )
				&& Number.isFinite( point.position.z )
				&& Number.isFinite( point.curvature )
				&& Number.isFinite( point.baseSpeedLimit )
			) ) ).toBe( true );
		},
	);
} );
