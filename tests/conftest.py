import os
import sys

import numpy as np
import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "backend")]


def pytest_configure(config):
    config.addinivalue_line("markers", "slow: runs AI separation / full analysis (minutes)")
    config.addinivalue_line("markers", "ui: browser tests (needs Playwright + Chromium)")


@pytest.fixture(scope="session")
def songs():
    from songgen import make_song
    cache = {}

    def get(style):
        if style not in cache:
            cache[style] = make_song(style)
        return cache[style]
    return get


def sdr(ref, est):
    return 10 * np.log10((ref ** 2).sum() / (((ref - est) ** 2).sum() + 1e-12))
