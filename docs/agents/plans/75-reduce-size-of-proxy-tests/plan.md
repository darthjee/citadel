# Plan: Reduce size of proxy tests

Issue: [75-reduce-size-of-proxy-tests.md](../../issues/75-reduce-size-of-proxy-tests.md)

## Overview
Split the six large PHPUnit files of the Tent extension into 27 classes grouped by behaviour, moving
the repeated scaffolding into 20 new files under `proxy/extension/tests/support/`, without dropping
any scenario.

See [proxy.md](proxy.md) for the full plan.
