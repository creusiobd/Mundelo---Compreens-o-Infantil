import {test} from 'node:test';
import assert from 'node:assert/strict';
import {IdentityFailure, identityFailureCode} from '../src/domain/adultIdentityFailure';
import {AdultSessionController, type AdultIdentityPort, type AdultState} from '../src/domain/adultIdentityPort';

test('provider failures preserve useful categories without propagating raw messages', () => {
  const cases = [
    [{code: 'invalid_credentials'}, 'INVALID_CREDENTIALS'],
    [{code: 'email_not_confirmed'}, 'EMAIL_UNCONFIRMED'],
    [{status: 403, message: 'Cadastro de ensaio indisponível'}, 'ACCESS_DENIED'],
    [{code: 'signup_disabled'}, 'ACCESS_DENIED'],
    [{code: 'hook_returned_error', status: 400}, 'OPERATION_FAILED'],
    [{status: 429}, 'RATE_LIMITED'],
    [{status: 503}, 'SERVICE_UNAVAILABLE'],
    [new TypeError('network'), 'SERVICE_UNAVAILABLE'],
    [{code: 'flow_state_expired'}, 'LINK_EXPIRED'],
    [{code: 'bad_code_verifier'}, 'INVALID_LINK'],
    [new Error('raw provider detail or callback'), 'OPERATION_FAILED'],
    [new IdentityFailure('SESSION_EXPIRED'), 'SESSION_EXPIRED'],
  ] as const;
  for (const [error, expected] of cases) assert.equal(identityFailureCode(error), expected);
});

test('a rejected login publishes the actual failure category and never grants acceptance', async () => {
  const states: AdultState[] = [];
  const denied = async () => {throw new IdentityFailure('INVALID_CREDENTIALS');};
  const port: AdultIdentityPort = {login: denied, accept: denied, bootstrap: denied, readSpace: denied, revoke: denied, signOut: denied};
  const controller = new AdultSessionController(port, state => states.push(state));
  await controller.login('adulto-a@example.invalid', 'exemplo-sintetico-123');
  assert.deepEqual(states.at(-1), {kind: 'UNCERTAIN', failure: 'INVALID_CREDENTIALS'});
  assert.equal(states.some(state => state.kind === 'ACCEPTANCE'), false);
});
