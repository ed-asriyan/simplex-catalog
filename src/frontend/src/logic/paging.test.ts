import { expect, it } from 'vitest';
import { pageCount, pageToOpen } from './paging';

// US-C10
it('counts the pages the items of a filter fill, a page holding the size and the last the rest', () => {
    expect(pageCount(10, 12)).toBe(1);
    expect(pageCount(12, 12)).toBe(1);
    expect(pageCount(13, 12)).toBe(2);
    expect(pageCount(17, 12)).toBe(2);
    expect(pageCount(25, 12)).toBe(3);
});

// US-C10, US-C8
it('counts one page for a list with no item', () => {
    expect(pageCount(0, 12)).toBe(1);
});

// US-C11
it('opens the page asked for when the list has it', () => {
    expect(pageToOpen(1, 16, 12)).toBe(1);
    expect(pageToOpen(2, 16, 12)).toBe(2);
});

// US-C11b
it('opens the last page when the page asked for is past it', () => {
    expect(pageToOpen(9, 16, 12)).toBe(2);
    expect(pageToOpen(2, 10, 12)).toBe(1);
    expect(pageToOpen(4, 25, 12)).toBe(3);
});

// US-C11b, US-C8
it('opens the first page when the list has no item', () => {
    expect(pageToOpen(3, 0, 12)).toBe(1);
});
