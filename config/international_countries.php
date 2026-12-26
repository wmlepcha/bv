<?php

/**
 * Countries international students register from. The two-letter code goes into the
 * Candidate ID like a state code, so it must never match an Indian state code
 * (e.g. Laos "LA" would clash with Ladakh). To add a country, append a line here.
 *
 * @return list<array{name: string, code: string}>
 */
return [
    ['name' => 'Nepal', 'code' => 'NP'],
    ['name' => 'Bhutan', 'code' => 'BT'],
    // Any other country: the student types its name (stored in users.country_name).
    ['name' => 'Other', 'code' => 'OT'],
];
