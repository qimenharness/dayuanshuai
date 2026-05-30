import { writable } from 'svelte/store';

export type AnimationState = 'idle' | 'listening' | 'thinking' | 'responding' | 'success' | 'error';

export interface AppState {
	animationState: AnimationState;
	transcript: string;
	response: string;
	isListening: boolean;
}

function createAppStore() {
	const { subscribe, update } = writable<AppState>({
		animationState: 'idle',
		transcript: '',
		response: '',
		isListening: true
	});

	return {
		subscribe,
		setAnimationState(state: AnimationState) {
			update(s => ({ ...s, animationState: state }));
		},
		setTranscript(text: string) {
			update(s => ({ ...s, transcript: text }));
		},
		setResponse(text: string) {
			update(s => ({ ...s, response: text }));
		},
		setListening(on: boolean) {
			update(s => ({ ...s, isListening: on }));
		}
	};
}

export const appStore = createAppStore();
