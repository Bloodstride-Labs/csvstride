#include "csvstride.h"
#include <assert.h>
int main(void) {
    const uint8_t input[] = "a,b\n1,2";
    uint8_t output[64];
    int32_t written = csv_rows(input,sizeof(input)-1,44,1,output,sizeof(output));
    assert(written==21 && output[0]=='[' && output[20]==']');
    return 0;
}
